import os
from contextlib import asynccontextmanager
from decimal import Decimal
from typing import Annotated
from uuid import uuid4

import psycopg
from fastapi import Depends, FastAPI, HTTPException, Request, Response
from psycopg.rows import dict_row
from psycopg.types.json import Jsonb
from pydantic import AfterValidator, BaseModel, ConfigDict, Field

from richtext import clean

DATABASE_URL = os.environ.get("DATABASE_URL", "postgresql://flipbook:flipbook@localhost:5432/flipbook")
CATALOG_TITLE = os.environ.get("CATALOG_TITLE", "Catálogo de exemplo")
CATALOG_EDITABLE = os.environ.get("CATALOG_EDITABLE", "true").strip().lower() in ("1", "true", "yes")
MAX_IMAGE_BYTES = 8 * 1024 * 1024
MAX_SECTIONS = 10

SCHEMA_UPDATES = """
ALTER TABLE catalog_sections ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;
ALTER TABLE catalog_items
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS image BYTEA,
  ADD COLUMN IF NOT EXISTS image_type TEXT,
  ADD COLUMN IF NOT EXISTS image_version TEXT;
"""


@asynccontextmanager
async def lifespan(_: FastAPI):
    with psycopg.connect(DATABASE_URL) as connection:
        connection.execute(SCHEMA_UPDATES)
    yield


app = FastAPI(title="Flipbook API", lifespan=lifespan)


def clean_description(value: str) -> str:
    return clean(value, max_length=160, max_lines=4)


def clean_spec(value: str) -> str:
    html = clean(value, max_length=50)
    if not html:
        raise ValueError("especificação vazia")
    return html


Description = Annotated[str, Field(max_length=4000), AfterValidator(clean_description)]
Spec = Annotated[str, Field(max_length=1000), AfterValidator(clean_spec)]


class ItemInput(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    section: str
    position: int | None = Field(default=None, ge=0, le=100_000)
    name: str = Field(min_length=1, max_length=45)
    code: str = Field(min_length=1, max_length=20)
    description: Description = ""
    specs: list[Spec] = Field(default=[], max_length=5)
    price: Decimal | None = Field(default=None, ge=0, max_digits=12, decimal_places=2)
    published: bool = True


class SectionInput(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    label: str = Field(min_length=1, max_length=30)
    summary: str = Field(default="", max_length=100)


def connect() -> psycopg.Connection:
    try:
        return psycopg.connect(DATABASE_URL, row_factory=dict_row)
    except psycopg.OperationalError as error:
        raise HTTPException(status_code=503, detail="Banco de dados indisponível") from error


def require_editable() -> None:
    if not CATALOG_EDITABLE:
        raise HTTPException(status_code=403, detail="Este catálogo é só leitura.")


EDIT = [Depends(require_editable)]


def found(row: dict | None, detail: str) -> dict:
    if row is None:
        raise HTTPException(status_code=404, detail=detail)
    return row


def read_sections(connection: psycopg.Connection) -> list[dict]:
    return connection.execute(
        "SELECT key, label, summary FROM catalog_sections WHERE deleted_at IS NULL ORDER BY position, key"
    ).fetchall()


def read_items(connection: psycopg.Connection) -> list[dict]:
    return connection.execute(
        """
        SELECT item.id, item.section, item.position, item.name, item.code, item.description, item.specs,
               item.price::text AS price, item.published, item.updated_at,
               '/api/items/' || item.id || '/image?v=' || item.image_version AS image_url
          FROM catalog_items AS item
          JOIN catalog_sections AS section ON section.key = item.section
         WHERE item.deleted_at IS NULL AND section.deleted_at IS NULL
         ORDER BY section.position, section.key, item.position, item.id
        """
    ).fetchall()


@app.get("/api/health")
def health() -> dict:
    with connect() as connection:
        connection.execute("SELECT 1")
    return {"status": "ok"}


@app.get("/api/catalog")
def catalog() -> dict:
    with connect() as connection:
        sections = read_sections(connection)
        items = [item for item in read_items(connection) if item["published"]]
    updated_at = max((item["updated_at"] for item in items), default=None)
    return {
        "title": CATALOG_TITLE,
        "editable": CATALOG_EDITABLE,
        "updated_at": updated_at,
        "sections": [
            {**section, "items": [item for item in items if item["section"] == section["key"]]}
            for section in sections
        ],
    }


@app.get("/api/items", dependencies=EDIT)
def list_items() -> dict:
    with connect() as connection:
        return {"sections": read_sections(connection), "items": read_items(connection)}


def item_values(connection: psycopg.Connection, item: ItemInput, item_id: int | None = None) -> dict:
    if not any(section["key"] == item.section for section in read_sections(connection)):
        raise HTTPException(status_code=422, detail="Seção não encontrada.")
    values = {**item.model_dump(), "specs": Jsonb(item.specs), "id": item_id}
    if item.position is None:
        values["position"] = connection.execute(
            """
            SELECT COALESCE(MAX(position), 0) + 1 AS position FROM catalog_items
             WHERE section = %(section)s AND deleted_at IS NULL AND id IS DISTINCT FROM %(id)s::bigint
            """,
            values,
        ).fetchone()["position"]
    return values


@app.post("/api/items", status_code=201, dependencies=EDIT)
def create_item(item: ItemInput) -> dict:
    with connect() as connection:
        return connection.execute(
            """
            INSERT INTO catalog_items (section, position, name, code, description, specs, price, published)
            VALUES (%(section)s, %(position)s, %(name)s, %(code)s, %(description)s, %(specs)s, %(price)s, %(published)s)
            RETURNING id
            """,
            item_values(connection, item),
        ).fetchone()


@app.put("/api/items/{item_id}", dependencies=EDIT)
def update_item(item_id: int, item: ItemInput) -> dict:
    with connect() as connection:
        row = connection.execute(
            """
            UPDATE catalog_items
               SET section = %(section)s, position = %(position)s, name = %(name)s, code = %(code)s,
                   description = %(description)s, specs = %(specs)s, price = %(price)s,
                   published = %(published)s, updated_at = now()
             WHERE id = %(id)s AND deleted_at IS NULL
            RETURNING id
            """,
            item_values(connection, item, item_id),
        ).fetchone()
        return found(row, "Item não encontrado.")


@app.delete("/api/items/{item_id}", status_code=204, dependencies=EDIT)
def delete_item(item_id: int) -> None:
    with connect() as connection:
        row = connection.execute(
            "UPDATE catalog_items SET deleted_at = now(), updated_at = now() WHERE id = %s AND deleted_at IS NULL RETURNING id",
            (item_id,),
        ).fetchone()
        found(row, "Item não encontrado.")


def image_type(content: bytes) -> str:
    if content.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if content.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if content[:4] == b"RIFF" and content[8:12] == b"WEBP":
        return "image/webp"
    raise HTTPException(status_code=422, detail="Envie uma imagem PNG, JPEG ou WebP.")


async def image_body(request: Request) -> bytes:
    content = bytearray()
    async for chunk in request.stream():
        content += chunk
        if len(content) > MAX_IMAGE_BYTES:
            raise HTTPException(status_code=413, detail="A imagem deve ter no máximo 8 MB.")
    return bytes(content)


def save_image(item_id: int, content: bytes | None) -> None:
    kind, version = (image_type(content), uuid4().hex[:12]) if content is not None else (None, None)
    with connect() as connection:
        row = connection.execute(
            """
            UPDATE catalog_items SET image = %s, image_type = %s, image_version = %s, updated_at = now()
             WHERE id = %s AND deleted_at IS NULL RETURNING id
            """,
            (content, kind, version, item_id),
        ).fetchone()
        found(row, "Item não encontrado.")


@app.get("/api/items/{item_id}/image")
def get_image(item_id: int) -> Response:
    with connect() as connection:
        row = connection.execute(
            """
            SELECT image, image_type FROM catalog_items
             WHERE id = %s AND deleted_at IS NULL AND image IS NOT NULL AND (published OR %s)
            """,
            (item_id, CATALOG_EDITABLE),
        ).fetchone()
    found(row, "Imagem não encontrada.")
    return Response(row["image"], media_type=row["image_type"],
                    headers={"Cache-Control": "private, max-age=86400", "X-Content-Type-Options": "nosniff"})


@app.put("/api/items/{item_id}/image", status_code=204, dependencies=EDIT)
def put_image(item_id: int, content: Annotated[bytes, Depends(image_body)]) -> None:
    save_image(item_id, content)


@app.delete("/api/items/{item_id}/image", status_code=204, dependencies=EDIT)
def delete_image(item_id: int) -> None:
    save_image(item_id, None)


@app.post("/api/sections", status_code=201, dependencies=EDIT)
def create_section(section: SectionInput) -> dict:
    with connect() as connection:
        if len(read_sections(connection)) >= MAX_SECTIONS:
            raise HTTPException(status_code=422, detail=f"O sumário comporta no máximo {MAX_SECTIONS} seções.")
        return connection.execute(
            """
            INSERT INTO catalog_sections (key, label, summary, position)
            SELECT %s, %s, %s, COALESCE(MAX(position), 0) + 1 FROM catalog_sections
            RETURNING key
            """,
            (f"secao-{uuid4().hex[:8]}", section.label, section.summary),
        ).fetchone()


@app.put("/api/sections/{key}", dependencies=EDIT)
def update_section(key: str, section: SectionInput) -> dict:
    with connect() as connection:
        row = connection.execute(
            "UPDATE catalog_sections SET label = %s, summary = %s WHERE key = %s AND deleted_at IS NULL RETURNING key",
            (section.label, section.summary, key),
        ).fetchone()
        return found(row, "Seção não encontrada.")


@app.delete("/api/sections/{key}", status_code=204, dependencies=EDIT)
def delete_section(key: str) -> None:
    with connect() as connection:
        row = connection.execute(
            "UPDATE catalog_sections SET deleted_at = now() WHERE key = %s AND deleted_at IS NULL RETURNING key",
            (key,),
        ).fetchone()
        found(row, "Seção não encontrada.")
