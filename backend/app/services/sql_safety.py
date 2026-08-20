"""
Defence-in-depth for LLM-generated SQL.

The DB connection itself is already a read-only role (see schema.sql:
floatchat_readonly has SELECT-only grants). This module is a second,
independent layer: even if that role were misconfigured, these checks
stop anything that isn't a single, bounded SELECT against the two
allowed tables.
"""
import re

import sqlparse

ALLOWED_TABLES = {"argo_floats", "argo_profiles"}

# Keywords that should never appear in a read-only analytics query
FORBIDDEN_KEYWORDS = {
    "insert", "update", "delete", "drop", "alter", "truncate", "create",
    "grant", "revoke", "copy", "call", "execute", "merge", "into",
    "pg_read_file", "pg_ls_dir", "dblink", "vacuum", "reindex",
}

DEFAULT_LIMIT = 500


class SQLValidationError(Exception):
    pass


def validate_and_cap(sql: str, max_rows: int = 1000) -> str:
    """Raise SQLValidationError if sql is unsafe; otherwise return a
    cleaned, LIMIT-capped version safe to execute."""
    if not sql or not sql.strip():
        raise SQLValidationError("Empty query generated.")

    statements = sqlparse.parse(sql.strip().rstrip(";"))
    if len(statements) != 1:
        raise SQLValidationError("Only a single SQL statement is allowed.")

    stmt = statements[0]
    stmt_type = stmt.get_type()
    if stmt_type != "SELECT":
        raise SQLValidationError(f"Only SELECT statements are allowed, got {stmt_type}.")

    lowered = sql.lower()

    for kw in FORBIDDEN_KEYWORDS:
        if re.search(rf"\b{kw}\b", lowered):
            raise SQLValidationError(f"Forbidden keyword detected: {kw}")

    # crude but effective: block stacked/injected statements and comments
    if ";" in sql.strip().rstrip(";"):
        raise SQLValidationError("Multiple statements are not allowed.")
    if "--" in sql or "/*" in sql:
        raise SQLValidationError("SQL comments are not allowed.")

    # table allow-list
    tables_referenced = set(re.findall(r"\bfrom\s+([a-zA-Z_][a-zA-Z0-9_]*)", lowered))
    tables_referenced |= set(re.findall(r"\bjoin\s+([a-zA-Z_][a-zA-Z0-9_]*)", lowered))
    if not tables_referenced:
        raise SQLValidationError("Could not determine referenced tables.")
    if not tables_referenced.issubset(ALLOWED_TABLES):
        bad = tables_referenced - ALLOWED_TABLES
        raise SQLValidationError(f"Query references disallowed table(s): {bad}")

    cleaned = sql.strip().rstrip(";")

    if not re.search(r"\blimit\s+\d+", lowered):
        cleaned += f" LIMIT {min(DEFAULT_LIMIT, max_rows)}"
    else:
        # enforce the row cap even if the model added its own LIMIT
        cleaned = re.sub(
            r"\blimit\s+(\d+)",
            lambda m: f"LIMIT {min(int(m.group(1)), max_rows)}",
            cleaned,
            flags=re.IGNORECASE,
        )

    return cleaned