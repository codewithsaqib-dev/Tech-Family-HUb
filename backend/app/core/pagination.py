"""Keyset (cursor) pagination on (timestamp DESC, id DESC). Stable under inserts and cheap at any depth."""

import base64
import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import Select, bindparam, tuple_
from sqlalchemy.orm import InstrumentedAttribute

from app.core.errors import BadRequest

DEFAULT_LIMIT = 12
MAX_LIMIT = 50


def encode_cursor(ts: datetime, row_id: uuid.UUID) -> str:
    raw = f"{ts.isoformat()}|{row_id}".encode()
    return base64.urlsafe_b64encode(raw).decode().rstrip("=")


def decode_cursor(cursor: str) -> tuple[datetime, uuid.UUID]:
    try:
        padded = cursor + "=" * (-len(cursor) % 4)
        ts_raw, id_raw = (
            base64.urlsafe_b64decode(padded.encode()).decode().split("|", 1)
        )
        return datetime.fromisoformat(ts_raw), uuid.UUID(id_raw)
    except (ValueError, UnicodeDecodeError) as exc:
        raise BadRequest("Invalid cursor.") from exc


def apply_keyset(
    stmt: Select[Any],
    ts_col: InstrumentedAttribute[datetime],
    id_col: InstrumentedAttribute[Any],
    cursor: str | None,
    limit: int,
) -> Select[Any]:
    """Orders newest first and fetches limit + 1 rows (the extra row tells us if there is a next page)."""
    if cursor:
        stmt = stmt.where(keyset_before(ts_col, id_col, cursor))
    return stmt.order_by(ts_col.desc(), id_col.desc()).limit(limit + 1)


def keyset_before(
    ts_col: InstrumentedAttribute[datetime],
    id_col: InstrumentedAttribute[Any],
    cursor: str,
) -> Any:
    """Row comparison (ts, id) < (:ts, :id): one range condition that PostgreSQL reads
    straight off a (ts DESC, id DESC) index."""
    ts, row_id = decode_cursor(cursor)
    return tuple_(ts_col, id_col) < tuple_(
        bindparam(None, ts, type_=ts_col.type),
        bindparam(None, row_id, type_=id_col.type),
    )


def split_page(rows: list[Any], limit: int) -> tuple[list[Any], bool]:
    return rows[:limit], len(rows) > limit


def clamp_limit(limit: int | None) -> int:
    if limit is None:
        return DEFAULT_LIMIT
    return max(1, min(limit, MAX_LIMIT))
