/**
 * Server-side Daeroom Cloud zero-dependency helper.
 * IMPORTANT: Only import this file in Next.js Server Components or Route Handlers.
 * Credentials are read strictly from server environment variables.
 */

const DEFAULT_DAEROOM_URL = "https://apiv1.daeroom.my.id";
const DEFAULT_BUCKET = "unpampride-assets";

function assertServerOnly() {
  if (typeof window !== "undefined") {
    throw new Error("daeroom.ts is server-only and cannot be executed in the browser.");
  }
}

export interface DaeroomQueryResponse<T = Record<string, unknown>> {
  rows: T[];
  rowCount?: number;
}

export async function daeroomQuery<T = Record<string, unknown>>(
  sql: string,
  params: unknown[] = [],
  options?: { readonly?: boolean }
): Promise<T[]> {
  assertServerOnly();

  const baseUrl = (process.env.DAEROOM_URL || DEFAULT_DAEROOM_URL).replace(/\/$/, "");
  const apiKey = options?.readonly
    ? process.env.DAEROOM_READONLY_KEY || process.env.DAEROOM_API_KEY
    : process.env.DAEROOM_API_KEY;

  if (!apiKey) {
    throw new Error("Daeroom Cloud API key is not configured on the server.");
  }

  const res = await fetch(`${baseUrl}/v1/query`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({ sql, params }),
    cache: "no-store",
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Daeroom query failed (${res.status}): ${text}`);
  }

  const payload = await res.json();
  if (Array.isArray(payload)) return payload as T[];
  if (Array.isArray(payload?.rows)) return payload.rows as T[];
  if (Array.isArray(payload?.data)) return payload.data as T[];
  if (Array.isArray(payload?.result?.rows)) return payload.result.rows as T[];
  return [];
}

export async function daeroomUpload(
  file: Blob,
  filename: string,
  customPath: string
): Promise<{ path: string; url: string }> {
  assertServerOnly();

  const baseUrl = (process.env.DAEROOM_URL || DEFAULT_DAEROOM_URL).replace(/\/$/, "");
  const apiKey = process.env.DAEROOM_API_KEY;
  if (!apiKey) {
    throw new Error("Daeroom Cloud API key is not configured on the server.");
  }

  const form = new FormData();
  form.append("file", file, filename);
  form.append("path", customPath);

  const res = await fetch(`${baseUrl}/v1/storage/upload`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
    body: form,
    cache: "no-store",
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Daeroom upload failed (${res.status}): ${text}`);
  }

  const payload = await res.json().catch(() => ({}));
  const resolvedPath = payload?.path || customPath;
  return {
    path: resolvedPath,
    url: buildDaeroomMediaUrl(resolvedPath),
  };
}

export function buildDaeroomMediaUrl(
  path: string,
  opts?: { width?: number; quality?: number; format?: string }
): string {
  const baseUrl = (process.env.DAEROOM_URL || DEFAULT_DAEROOM_URL).replace(/\/$/, "");
  const bucket = process.env.DAEROOM_S3_BUCKET || DEFAULT_BUCKET;
  const width = opts?.width ?? 800;
  const quality = opts?.quality ?? 80;
  const format = opts?.format ?? "auto";
  const cleanPath = path.replace(/^\/+/, "");
  return `${baseUrl}/v1/storage/media?bucket=${encodeURIComponent(bucket)}&path=${encodeURIComponent(cleanPath)}&w=${width}&q=${quality}&format=${format}`;
}
