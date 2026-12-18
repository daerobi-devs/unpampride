import asyncio
import logging
from typing import Any
from fastapi import WebSocket

logger = logging.getLogger(__name__)


class ConnectionManager:
    """In-memory WebSocket connection manager scoped per chat room."""

    def __init__(self) -> None:
        self._rooms: dict[str, dict[WebSocket, str]] = {}
        self._lock = asyncio.Lock()

    async def connect(self, room_id: str, websocket: WebSocket, user_id: str) -> None:
        await websocket.accept()
        async with self._lock:
            room_key = str(room_id)
            if room_key not in self._rooms:
                self._rooms[room_key] = {}
            self._rooms[room_key][websocket] = str(user_id)

    async def disconnect(self, room_id: str, websocket: WebSocket) -> None:
        async with self._lock:
            room_key = str(room_id)
            conns = self._rooms.get(room_key)
            if conns and websocket in conns:
                conns.pop(websocket, None)
                if not conns:
                    self._rooms.pop(room_key, None)

    async def broadcast_to_room(self, room_id: str, payload: dict[str, Any]) -> None:
        room_key = str(room_id)
        async with self._lock:
            targets = list(self._rooms.get(room_key, {}).keys())

        if not targets:
            return

        stale: list[WebSocket] = []
        for ws in targets:
            try:
                await ws.send_json(payload)
            except Exception as exc:
                logger.debug("WebSocket send failed in room %s: %s", room_key, exc)
                stale.append(ws)

        if stale:
            async with self._lock:
                conns = self._rooms.get(room_key)
                if conns:
                    for ws in stale:
                        conns.pop(ws, None)
                    if not conns:
                        self._rooms.pop(room_key, None)

    async def disconnect_user_from_room(self, room_id: str, user_id: str, code: int = 4003) -> None:
        room_key = str(room_id)
        uid = str(user_id)
        async with self._lock:
            conns = self._rooms.get(room_key, {})
            targets = [ws for ws, owner in conns.items() if owner == uid]
            for ws in targets:
                conns.pop(ws, None)
            if room_key in self._rooms and not self._rooms[room_key]:
                self._rooms.pop(room_key, None)

        for ws in targets:
            try:
                await ws.close(code=code)
            except Exception:
                pass

    async def get_online_users(self, room_id: str) -> list[str]:
        room_key = str(room_id)
        async with self._lock:
            conns = self._rooms.get(room_key, {})
            return sorted(set(conns.values()))


ws_manager = ConnectionManager()
