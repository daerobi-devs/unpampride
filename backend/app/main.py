"""FastAPI application entry point for UNPAM PRIDE Backend."""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager
from typing import Any

from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.core.config import settings
from app.routers import admin, auth, calls, career, chat, discovery, notes, push, rooms, sessions
from app.services import daeroom

logger = logging.getLogger(__name__)

@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Manage shared HTTP connection pool lifecycle."""
    try:
        yield
    finally:
        await daeroom.close_http_client()


app = FastAPI(
    title="UNPAM PRIDE API",
    description="Platform Peer-Learning Matchmaking, Study Pods, Project Hub, dan Campus Connect Universitas Pamulang.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(daeroom.DaeroomError)
async def daeroom_error_handler(_request: Request, exc: daeroom.DaeroomError) -> JSONResponse:
    logger.error("Daeroom Cloud error: %s", exc)
    return JSONResponse(
        status_code=status.HTTP_502_BAD_GATEWAY,
        content={"detail": "Layanan basis data sedang mengalami gangguan. Silakan coba lagi."},
    )


@app.get("/api/health", tags=["health"])
async def health_check() -> dict[str, Any]:
    """Verify FastAPI service and live db_unpampride connectivity."""
    db_ok = False
    try:
        row = await daeroom.query_one("SELECT 1 AS ok", readonly=True)
        db_ok = bool(row and row.get("ok") == 1)
    except Exception as exc:
        logger.warning("Health DB check failed: %s", exc)
    return {
        "status": "ok" if db_ok else "degraded",
        "service": "unpampride-backend",
        "database": "connected" if db_ok else "unreachable",
    }


app.include_router(auth.router)
app.include_router(discovery.router)
app.include_router(rooms.router)
app.include_router(chat.router)
app.include_router(sessions.router)
app.include_router(admin.router)
app.include_router(push.router)
app.include_router(calls.router)
app.include_router(notes.router)
app.include_router(career.router)
