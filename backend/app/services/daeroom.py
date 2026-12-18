"""Async Daeroom Cloud client for PostgreSQL query execution and S3 media storage."""

import logging
from typing import Any
from urllib.parse import quote

import httpx

from app.core.config import settings

logger = logging.getLogger(__name__)

DEFAULT_TIMEOUT = httpx.Timeout(30.0, connect=10.0)
_CLIENT_LIMITS = httpx.Limits(
    max_connections=40,
    max_keepalive_connections=20,
    keepalive_expiry=60.0,
)
_http_client: httpx.AsyncClient | None = None


def get_http_client() -> httpx.AsyncClient:
    """Return a shared keep-alive AsyncClient so Daeroom API calls reuse TCP/TLS connections."""
    global _http_client
    if _http_client is None or _http_client.is_closed:
        _http_client = httpx.AsyncClient(
            timeout=DEFAULT_TIMEOUT,
            limits=_CLIENT_LIMITS,
        )
    return _http_client


async def close_http_client() -> None:
    """Close the shared AsyncClient cleanly on FastAPI shutdown."""
    global _http_client
    if _http_client is not None and not _http_client.is_closed:
        await _http_client.aclose()
    _http_client = None


class DaeroomError(Exception):
    """Raised when a Daeroom Cloud API request fails."""

    def __init__(
        self,
        message: str,
        status_code: int | None = None,
        payload: Any = None,
    ) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.payload = payload


def _auth_headers(readonly: bool = False) -> dict[str, str]:
    api_key = (
        settings.DAEROOM_READONLY_KEY
        if readonly and settings.DAEROOM_READONLY_KEY
        else settings.DAEROOM_API_KEY
    )
    return {"Authorization": f"Bearer {api_key}"}


def _extract_rows(payload: Any) -> list[dict[str, Any]]:
    """Normalize Daeroom Cloud /v1/query JSON response into a list of row dicts.

    Live Daeroom Cloud returns:
    {"success": true, "project": "unpampride", "columns": [...], "rows": [...], "rowCount": N}
    """
    if isinstance(payload, list):
        return payload
    if isinstance(payload, dict):
        if isinstance(payload.get("rows"), list):
            return payload["rows"]
        data = payload.get("data")
        if isinstance(data, list):
            return data
        if isinstance(data, dict) and isinstance(data.get("rows"), list):
            return data["rows"]
    return []


async def query_db(
    sql: str,
    params: list[Any] | None = None,
    *,
    readonly: bool = False,
) -> list[dict[str, Any]]:
    """Execute a parameterized SQL query ($1, $2, ...) against db_unpampride via Daeroom Cloud."""
    url = f"{settings.DAEROOM_URL.rstrip('/')}/v1/query"
    body = {"sql": sql, "params": params if params is not None else []}
    headers = {
        **_auth_headers(readonly=readonly),
        "Content-Type": "application/json",
    }

    client = get_http_client()
    response = await client.post(url, json=body, headers=headers)

    if response.status_code >= 400:
        try:
            err_payload = response.json()
        except ValueError:
            err_payload = response.text
        logger.error(
            "Daeroom query failed (%s): %s",
            response.status_code,
            err_payload,
        )
        raise DaeroomError(
            f"Daeroom query failed with HTTP {response.status_code}: {err_payload}",
            status_code=response.status_code,
            payload=err_payload,
        )

    try:
        payload = response.json()
    except ValueError as exc:
        raise DaeroomError(
            f"Daeroom query returned non-JSON body: {response.text[:200]}",
            status_code=response.status_code,
        ) from exc

    if isinstance(payload, dict) and (payload.get("success") is False or payload.get("error")):
        raise DaeroomError(
            f"Daeroom query error: {payload.get('error')}",
            status_code=response.status_code,
            payload=payload,
        )

    return _extract_rows(payload)


async def query_one(
    sql: str,
    params: list[Any] | None = None,
    *,
    readonly: bool = False,
) -> dict[str, Any] | None:
    """Execute a parameterized SQL query and return the first row or None."""
    rows = await query_db(sql, params, readonly=readonly)
    return rows[0] if rows else None


async def upload_file(
    file_bytes: bytes,
    filename: str,
    content_type: str,
    custom_path: str,
) -> dict[str, Any]:
    """Upload a binary object to Daeroom S3 storage (bucket unpampride-assets).

    Live Daeroom Cloud returns:
    {"success": true, "project": "unpampride", "bucket": "unpampride-assets",
     "name": "<path>", "size": N, "url": "https://s3.daeroom.my.id/..."}
    """
    url = f"{settings.DAEROOM_URL.rstrip('/')}/v1/storage/upload"
    clean_path = custom_path.lstrip("/")
    headers = _auth_headers(readonly=False)
    files = {"file": (filename, file_bytes, content_type)}
    data = {"path": clean_path}

    client = get_http_client()
    response = await client.post(url, files=files, data=data, headers=headers)

    if response.status_code >= 400:
        try:
            err_payload = response.json()
        except ValueError:
            err_payload = response.text
        logger.error(
            "Daeroom upload failed (%s) for path=%s: %s",
            response.status_code,
            clean_path,
            err_payload,
        )
        raise DaeroomError(
            f"Daeroom upload failed with HTTP {response.status_code}: {err_payload}",
            status_code=response.status_code,
            payload=err_payload,
        )

    try:
        payload = response.json()
    except ValueError:
        payload = {"raw": response.text}

    stored_path = (
        payload.get("name")
        or payload.get("path")
        or (payload.get("data", {}).get("path") if isinstance(payload.get("data"), dict) else None)
        or clean_path
    )
    return {
        "path": stored_path,
        "name": stored_path,
        "bucket": payload.get("bucket") or settings.DAEROOM_S3_BUCKET,
        "size": payload.get("size", len(file_bytes)),
        "url": payload.get("url", ""),
        "media_url": build_media_url(stored_path),
        "raw": payload,
    }


async def delete_file(path: str | None) -> bool:
    """Delete an object from Daeroom S3 storage via DELETE /v1/storage/upload.

    Fails gracefully with warning logging if the object is already missing or unreachable.
    """
    if not path:
        return False
    clean_path = path.lstrip("/")
    url = f"{settings.DAEROOM_URL.rstrip('/')}/v1/storage/upload"
    headers = {
        **_auth_headers(readonly=False),
        "Content-Type": "application/json",
    }

    try:
        client = get_http_client()
        response = await client.request(
            "DELETE",
            url,
            headers=headers,
            json={"fileName": clean_path},
        )
        if 200 <= response.status_code < 300:
            logger.info("Deleted Daeroom storage object: %s", clean_path)
            return True
        logger.warning(
            "Daeroom delete failed (%s) for '%s': %s",
            response.status_code,
            clean_path,
            response.text[:200],
        )
        return False
    except httpx.HTTPError as exc:
        logger.warning("Daeroom delete HTTP error for '%s': %s", clean_path, exc)
        return False


def build_media_url(path: str | None, width: int = 800, quality: int = 80) -> str:
    """Build optimized Daeroom media proxy URL for unpampride-assets."""
    if not path:
        return ""
    clean_path = path.lstrip("/")
    encoded_path = quote(clean_path, safe="/")
    base = settings.DAEROOM_URL.rstrip("/")
    return (
        f"{base}/v1/storage/media"
        f"?bucket={settings.DAEROOM_S3_BUCKET}"
        f"&path={encoded_path}"
        f"&w={width}"
        f"&q={quality}"
        f"&format=auto"
    )
