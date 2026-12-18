"""Initialize db_unpampride schema and seed UNPAM catalog + demo data via Daeroom Cloud."""

import asyncio
import sys
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.services import daeroom

SQL_DIR = BACKEND_ROOT / "sql"
SCHEMA_FILE = SQL_DIR / "schema.sql"
SEED_FILE = SQL_DIR / "seed_unpam.sql"

ALL_TABLES = [
    "faculties",
    "majors",
    "users",
    "topics",
    "user_topics",
    "availability_slots",
    "rooms",
    "room_topics",
    "project_roles",
    "room_members",
    "room_join_requests",
    "match_requests",
    "messages",
    "study_sessions",
    "peer_reviews",
    "verification_requests",
    "user_blocks",
    "reports",
]


def split_sql_statements(sql_text: str) -> list[str]:
    """Split a SQL script into individual statements safely respecting quoted strings & comments."""
    statements: list[str] = []
    buf: list[str] = []
    in_single_quote = False
    in_line_comment = False
    i = 0
    length = len(sql_text)

    while i < length:
        ch = sql_text[i]
        nxt = sql_text[i + 1] if i + 1 < length else ""

        if in_line_comment:
            if ch == "\n":
                in_line_comment = False
                buf.append(ch)
            i += 1
            continue

        if not in_single_quote and ch == "-" and nxt == "-":
            in_line_comment = True
            i += 2
            continue

        if ch == "'":
            buf.append(ch)
            if in_single_quote and nxt == "'":
                buf.append(nxt)
                i += 2
                continue
            in_single_quote = not in_single_quote
            i += 1
            continue

        if not in_single_quote and ch == ";":
            stmt = "".join(buf).strip()
            if stmt:
                statements.append(stmt)
            buf = []
            i += 1
            continue

        buf.append(ch)
        i += 1

    trailing = "".join(buf).strip()
    if trailing:
        statements.append(trailing)
    return statements


async def run_sql_file(path: Path) -> int:
    """Execute every statement in a SQL file sequentially via Daeroom Cloud /v1/query."""
    raw_sql = path.read_text(encoding="utf-8")
    statements = split_sql_statements(raw_sql)
    for idx, stmt in enumerate(statements, start=1):
        try:
            await daeroom.query_db(stmt)
        except Exception as exc:
            preview = stmt[:160].replace("\n", " ")
            raise RuntimeError(
                f"Failed executing {path.name} statement #{idx} ({preview}...): {exc}"
            ) from exc
    return len(statements)


async def verify_database() -> dict[str, int]:
    """Verify current database is db_unpampride and fetch row counts for all tables."""
    db_info = await daeroom.query_one("SELECT current_database() AS db_name")
    db_name = db_info["db_name"] if db_info else "unknown"
    if db_name != "db_unpampride":
        raise RuntimeError(
            f"SAFETY ABORT: Expected database 'db_unpampride', got '{db_name}'."
        )
    print(f"Verified target database: {db_name}")

    counts: dict[str, int] = {}
    for table in ALL_TABLES:
        row = await daeroom.query_one(f"SELECT COUNT(*)::int AS cnt FROM {table}")
        counts[table] = int(row["cnt"]) if row else 0
    return counts


async def main() -> None:
    print("Checking target database before applying migrations...")
    db_info = await daeroom.query_one("SELECT current_database() AS db_name")
    db_name = db_info["db_name"] if db_info else "unknown"
    if db_name != "db_unpampride":
        raise RuntimeError(
            f"SAFETY ABORT: Expected 'db_unpampride', connected to '{db_name}'."
        )
    print(f"Connected to {db_name}.")

    schema_count = await run_sql_file(SCHEMA_FILE)
    print(f"Applied {SCHEMA_FILE.name}: {schema_count} statements executed.")

    seed_count = await run_sql_file(SEED_FILE)
    print(f"Applied {SEED_FILE.name}: {seed_count} statements executed.")

    counts = await verify_database()
    print("\nVerified table row counts in db_unpampride:")
    for table, count in counts.items():
        print(f"  - {table:<24}: {count}")


if __name__ == "__main__":
    asyncio.run(main())
