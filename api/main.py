"""Small read-only API that serves the catalog the flipbook shows."""

import os
from decimal import Decimal

import psycopg
from fastapi import FastAPI, HTTPException
from psycopg.rows import dict_row

DATABASE_URL = os.environ.get("DATABASE_URL", "postgresql://flipbook:flipbook@localhost:5432/flipbook")
CATALOG_TITLE = os.environ.get("CATALOG_TITLE", "Catálogo de exemplo")

app = FastAPI(title="Flipbook API")


def connect() -> psycopg.Connection:
    try:
        return psycopg.connect(DATABASE_URL, row_factory=dict_row)
    except psycopg.OperationalError as error:
        raise HTTPException(status_code=503, detail="Banco de dados indisponível") from error


def _price(value: Decimal | None) -> str | None:
    return None if value is None else f"{value:.2f}"


@app.get("/api/health")
def health() -> dict:
    with connect() as connection:
        connection.execute("SELECT 1")
    return {"status": "ok"}


@app.get("/api/catalog")
def catalog() -> dict:
    """Sections in order, each with its published items in order."""
    with connect() as connection:
        sections = connection.execute(
            "SELECT key, label, summary FROM catalog_sections ORDER BY position, key"
        ).fetchall()
        items = connection.execute(
            """
            SELECT id, section, name, code, description, specs, price, updated_at
              FROM catalog_items
             WHERE published
             ORDER BY section, position, id
            """
        ).fetchall()

    by_section: dict[str, list[dict]] = {section["key"]: [] for section in sections}
    updated_at = None
    for item in items:
        by_section.setdefault(item["section"], []).append({
            "id": item["id"],
            "name": item["name"],
            "code": item["code"],
            "description": item["description"],
            "specs": item["specs"] or [],
            "price": _price(item["price"]),
        })
        if updated_at is None or item["updated_at"] > updated_at:
            updated_at = item["updated_at"]

    return {
        "title": CATALOG_TITLE,
        "updated_at": updated_at.isoformat() if updated_at else None,
        "sections": [{**section, "items": by_section[section["key"]]} for section in sections],
    }
