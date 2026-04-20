from datetime import UTC, datetime
import secrets

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.app.api.folders import get_folder_or_404
from backend.app.api.notes import get_note_or_404
from backend.app.core.security import get_current_admin
from backend.app.db.session import get_db
from backend.app.models.share_link import ShareLink
from backend.app.schemas.share_link import ShareLinkCreate, ShareLinkOut


router = APIRouter(prefix="/share-links", tags=["share-links"])


def utc_now() -> datetime:
    return datetime.utcnow()


def to_utc_naive(value: datetime | None) -> datetime | None:
    if value is None:
        return None
    if value.tzinfo is None:
        return value
    return value.astimezone(UTC).replace(tzinfo=None)


def share_link_is_active(link: ShareLink) -> bool:
    if link.revoked_at is not None:
        return False
    if link.expires_at is not None and link.expires_at <= utc_now():
        return False
    if link.target_type == "note" and link.note_id is None:
        return False
    if link.target_type == "folder" and link.folder_id is None:
        return False
    return True


def to_share_link_out(link: ShareLink) -> ShareLinkOut:
    return ShareLinkOut(
        id=link.id,
        token=link.token,
        name=link.name,
        target_type=link.target_type,
        note_id=link.note_id,
        folder_id=link.folder_id,
        expires_at=link.expires_at,
        revoked_at=link.revoked_at,
        created_at=link.created_at,
        last_used_at=link.last_used_at,
        use_count=link.use_count,
        is_active=share_link_is_active(link),
    )


def get_share_link_or_404(db: Session, link_id: int) -> ShareLink:
    link = db.get(ShareLink, link_id)
    if link is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Share link not found")
    return link


def make_unique_token(db: Session) -> str:
    while True:
        token = secrets.token_urlsafe(24)
        exists = db.scalar(select(ShareLink.id).where(ShareLink.token == token))
        if exists is None:
            return token


@router.get("", response_model=list[ShareLinkOut])
def list_share_links(
    _admin: str = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> list[ShareLinkOut]:
    links = db.scalars(select(ShareLink).order_by(ShareLink.created_at.desc())).all()
    return [to_share_link_out(link) for link in links]


@router.post("", response_model=ShareLinkOut, status_code=status.HTTP_201_CREATED)
def create_share_link(
    payload: ShareLinkCreate,
    _admin: str = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> ShareLinkOut:
    if payload.target_type == "note":
        if payload.note_id is None or payload.folder_id is not None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="A note share link requires note_id only",
            )
        get_note_or_404(db, payload.note_id)
    else:
        if payload.folder_id is None or payload.note_id is not None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="A folder share link requires folder_id only",
            )
        get_folder_or_404(db, payload.folder_id)

    link = ShareLink(
        token=make_unique_token(db),
        name=payload.name.strip(),
        target_type=payload.target_type,
        note_id=payload.note_id,
        folder_id=payload.folder_id,
        expires_at=to_utc_naive(payload.expires_at),
    )
    db.add(link)
    db.commit()
    db.refresh(link)
    return to_share_link_out(link)


@router.post("/{link_id}/revoke", response_model=ShareLinkOut)
def revoke_share_link(
    link_id: int,
    _admin: str = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> ShareLinkOut:
    link = get_share_link_or_404(db, link_id)
    if link.revoked_at is None:
        link.revoked_at = utc_now()
    db.commit()
    db.refresh(link)
    return to_share_link_out(link)


@router.delete("/{link_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_share_link(
    link_id: int,
    _admin: str = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> None:
    link = get_share_link_or_404(db, link_id)
    db.delete(link)
    db.commit()
