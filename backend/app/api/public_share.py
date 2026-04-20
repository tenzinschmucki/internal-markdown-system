from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.app.api.folders import collect_descendant_folder_ids
from backend.app.db.session import get_db
from backend.app.models.folder import Folder
from backend.app.models.note import Note
from backend.app.models.share_link import ShareLink
from backend.app.schemas.folder import FolderNode
from backend.app.schemas.note import NoteOut, NoteSummaryOut
from backend.app.schemas.share_link import PublicShareResponse


router = APIRouter(prefix="/share", tags=["public-share"])


def get_valid_share_link(db: Session, token: str) -> ShareLink:
    link = db.scalar(select(ShareLink).where(ShareLink.token == token))
    if link is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Share link not found")
    if link.revoked_at is not None:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Share link was revoked")
    if link.expires_at is not None and link.expires_at <= datetime.utcnow():
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Share link has expired")
    return link


def mark_share_link_used(db: Session, link: ShareLink) -> None:
    link.last_used_at = datetime.utcnow()
    link.use_count = (link.use_count or 0) + 1
    db.commit()
    db.refresh(link)


def get_public_note_or_404(db: Session, note_id: int) -> Note:
    note = db.get(Note, note_id)
    if note is None or note.is_archived:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Note not found")
    return note


def build_public_folder_tree(db: Session, folder_id: int) -> FolderNode:
    folder_ids = collect_descendant_folder_ids(db, folder_id)
    folders = list(
        db.scalars(
            select(Folder)
            .where(Folder.id.in_(folder_ids))
            .order_by(Folder.display_order, Folder.name)
        )
    )
    notes = list(
        db.scalars(
            select(Note)
            .where(Note.folder_id.in_(folder_ids), Note.is_archived.is_(False))
            .order_by(Note.display_order, Note.updated_at.desc())
        )
    )

    nodes = {
        folder.id: FolderNode(
            id=folder.id,
            parent_id=folder.parent_id,
            name=folder.name,
            display_order=folder.display_order,
            created_at=folder.created_at,
            updated_at=folder.updated_at,
        )
        for folder in folders
    }
    for folder in folders:
        if folder.id == folder_id:
            continue
        if folder.parent_id in nodes:
            nodes[folder.parent_id].children.append(nodes[folder.id])

    for note in notes:
        if note.folder_id in nodes:
            nodes[note.folder_id].notes.append(NoteSummaryOut.model_validate(note))

    if folder_id not in nodes:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Shared folder not found")
    return nodes[folder_id]


def note_is_allowed_for_link(db: Session, link: ShareLink, note: Note) -> bool:
    if link.target_type == "note":
        return link.note_id == note.id
    if link.folder_id is None or note.folder_id is None:
        return False
    return note.folder_id in collect_descendant_folder_ids(db, link.folder_id)


@router.get("/{token}", response_model=PublicShareResponse)
def get_shared_target(token: str, db: Session = Depends(get_db)) -> PublicShareResponse:
    link = get_valid_share_link(db, token)
    if link.target_type == "note":
        if link.note_id is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Shared note not found")
        note = get_public_note_or_404(db, link.note_id)
        mark_share_link_used(db, link)
        return PublicShareResponse(
            token_name=link.name,
            target_type=link.target_type,
            note=NoteOut.model_validate(note),
            expires_at=link.expires_at,
        )

    if link.folder_id is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Shared folder not found")
    folder = build_public_folder_tree(db, link.folder_id)
    mark_share_link_used(db, link)
    return PublicShareResponse(
        token_name=link.name,
        target_type=link.target_type,
        folder=folder,
        expires_at=link.expires_at,
    )


@router.get("/{token}/notes/{note_id}", response_model=NoteOut)
def get_shared_note(
    token: str,
    note_id: int,
    db: Session = Depends(get_db),
) -> Note:
    link = get_valid_share_link(db, token)
    note = get_public_note_or_404(db, note_id)
    if not note_is_allowed_for_link(db, link, note):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This note is not included in the share link",
        )
    mark_share_link_used(db, link)
    return note
