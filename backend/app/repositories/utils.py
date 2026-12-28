def like_pattern(term: str) -> str:
    """Case-insensitive LIKE pattern with %, _ and \\ escaped (use with escape="\\").
    Portable across SQLite and PostgreSQL; PostgreSQL can add pg_trgm indexes later."""
    escaped = term.lower().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    return f"%{escaped}%"
