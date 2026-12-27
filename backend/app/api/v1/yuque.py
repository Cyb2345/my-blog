import re
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Path, Query, Response
from pydantic import BaseModel, Field, SecretStr
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.deps import get_db, require_admin
from app.models.admin_system import YuqueConnection
from app.models.post import Post
from app.models.user import User
from app.services import yuque_service as yuque
from app.services.file_storage_config_service import decrypt_secret, encrypt_secret
from app.utils.response import ok


def no_store(response: Response):
    response.headers["Cache-Control"] = "private, no-store"


router = APIRouter(prefix="/admin/yuque", tags=["admin-yuque"], dependencies=[Depends(no_store)])
Admin = Annotated[User, Depends(require_admin)]
Database = Annotated[Session, Depends(get_db)]


class ConnectionInput(BaseModel):
    namespace: str
    token: SecretStr


class BrowserStatusInput(BaseModel):
    slugs: list[Annotated[str, Field(pattern=r"^yuque-web-[0-9a-f]{64}$")]] = Field(max_length=500)


@router.post("/browser/status")
def browser_status(payload: BrowserStatusInput, current_user: Admin, db: Database):
    """Check browser imports without receiving the Yuque URLs, titles or article bodies."""
    return ok(list(db.scalars(select(Post.slug).where(Post.slug.in_(payload.slugs)))))


def _token(connection: YuqueConnection) -> str:
    token = decrypt_secret(connection.token_encrypted)
    if not token:
        raise HTTPException(400, "令牌已失效，请重新连接语雀")
    return token


def _titles(db: Session, namespace: str, token: str, offset: int):
    items, more = yuque.list_titles(namespace, token, offset)
    slugs = [f"yuque-{item['id']}" for item in items]
    existing = set(db.scalars(select(Post.slug).where(Post.slug.in_(slugs))))
    for item, slug in zip(items, slugs):
        item["imported"] = slug in existing
    return ok({"namespace": namespace, "items": items, "has_more": more})


@router.put("/connection")
def connect(payload: ConnectionInput, current_user: Admin, db: Database):
    settings = get_settings()
    if settings.SECRET_KEY.startswith("please-change-me"):
        raise HTTPException(400, "请先设置服务端 SECRET_KEY 再连接语雀")
    namespace = yuque.parse_namespace(payload.namespace)
    token = payload.token.get_secret_value().strip()
    if not re.fullmatch(r"[!-~]{1,512}", token):
        raise HTTPException(400, "语雀令牌格式无效")
    result = _titles(db, namespace, token, 0)
    db.merge(YuqueConnection(user_id=current_user.id, namespace=namespace, token_encrypted=encrypt_secret(token)))
    db.commit()
    return result


@router.delete("/connection")
def disconnect(current_user: Admin, db: Database):
    connection = db.get(YuqueConnection, current_user.id)
    if connection:
        db.delete(connection)
        db.commit()
    return ok()


@router.get("/docs")
def titles(current_user: Admin, db: Database, offset: int = Query(0, ge=0)):
    connection = db.get(YuqueConnection, current_user.id)
    if not connection:
        return ok({"namespace": "", "items": [], "has_more": False})
    return _titles(db, connection.namespace, _token(connection), offset)


@router.get("/docs/{doc_id}")
def preview(current_user: Admin, db: Database, doc_id: int = Path(gt=0)):
    connection = db.get(YuqueConnection, current_user.id)
    if not connection:
        raise HTTPException(400, "请先连接语雀知识库")
    return ok(yuque.get_document(connection.namespace, _token(connection), doc_id))
