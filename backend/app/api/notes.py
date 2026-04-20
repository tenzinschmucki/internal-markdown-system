from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from backend.app.api.folders import get_folder_or_404
from backend.app.core.security import get_current_admin
from backend.app.db.session import get_db
from backend.app.models.note import Note
from backend.app.models.note_history import NoteHistory
from backend.app.schemas.note import (
    NoteCreate,
    NoteMove,
    NoteOut,
    NoteReorder,
    NoteSummaryOut,
    NoteUpdate,
)
from backend.app.schemas.note_history import NoteHistoryOut


router = APIRouter(prefix="/notes", tags=["notes"])


def get_note_or_404(db: Session, note_id: int) -> Note:
    note = db.get(Note, note_id)
    if note is None or note.is_archived:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Note not found")
    return note


def add_history(
    db: Session,
    note_id: int,
    action: str,
    old_value: str | None = None,
    new_value: str | None = None,
) -> None:
    db.add(
        NoteHistory(
            note_id=note_id,
            action=action,
            old_value=old_value,
            new_value=new_value,
        )
    )


@router.get("", response_model=list[NoteSummaryOut])
def list_notes(
    folder_id: int | None = Query(default=None),
    root_only: bool = Query(default=False),
    q: str | None = Query(default=None),
    _admin: str = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> list[Note]:
    statement = select(Note).where(Note.is_archived.is_(False))
    if root_only:
        statement = statement.where(Note.folder_id.is_(None))
    elif folder_id is not None:
        statement = statement.where(Note.folder_id == folder_id)
    if q:
        pattern = f"%{q.strip()}%"
        statement = statement.where(or_(Note.title.ilike(pattern), Note.markdown_content.ilike(pattern)))
    statement = statement.order_by(Note.display_order, Note.updated_at.desc())
    return list(db.scalars(statement))


@router.get("/{note_id}", response_model=NoteOut)
def get_note(
    note_id: int,
    _admin: str = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> Note:
    return get_note_or_404(db, note_id)


@router.post("", response_model=NoteOut, status_code=status.HTTP_201_CREATED)
def create_note(
    payload: NoteCreate,
    _admin: str = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> Note:
    if payload.folder_id is not None:
        get_folder_or_404(db, payload.folder_id)

    note = Note(
        folder_id=payload.folder_id,
        title=payload.title.strip(),
        slug=payload.slug,
        markdown_content=payload.markdown_content,
        display_order=payload.display_order,
    )
    db.add(note)
    db.flush()
    add_history(db, note.id, "created", None, note.title)
    db.commit()
    db.refresh(note)
    return note


@router.put("/{note_id}", response_model=NoteOut)
def update_note(
    note_id: int,
    payload: NoteUpdate,
    _admin: str = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> Note:
    note = get_note_or_404(db, note_id)
    if payload.title is not None and payload.title.strip() != note.title:
        add_history(db, note.id, "title_updated", note.title, payload.title.strip())
        note.title = payload.title.strip()
    if payload.slug is not None and payload.slug != note.slug:
        add_history(db, note.id, "slug_updated", note.slug, payload.slug)
        note.slug = payload.slug
    if payload.markdown_content is not None and payload.markdown_content != note.markdown_content:
        add_history(db, note.id, "content_updated", note.markdown_content, payload.markdown_content)
        note.markdown_content = payload.markdown_content
    note.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(note)
    return note


@router.delete("/{note_id}", status_code=status.HTTP_204_NO_CONTENT)
def archive_note(
    note_id: int,
    _admin: str = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> None:
    note = get_note_or_404(db, note_id)
    note.is_archived = True
    note.updated_at = datetime.utcnow()
    add_history(db, note.id, "archived", note.title, None)
    db.commit()


@router.post("/{note_id}/move", response_model=NoteOut)
def move_note(
    note_id: int,
    payload: NoteMove,
    _admin: str = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> Note:
    note = get_note_or_404(db, note_id)
    if payload.folder_id is not None:
        get_folder_or_404(db, payload.folder_id)
    old_value = str(note.folder_id) if note.folder_id is not None else None
    new_value = str(payload.folder_id) if payload.folder_id is not None else None
    note.folder_id = payload.folder_id
    note.updated_at = datetime.utcnow()
    add_history(db, note.id, "moved", old_value, new_value)
    db.commit()
    db.refresh(note)
    return note


@router.post("/{note_id}/reorder", response_model=NoteOut)
def reorder_note(
    note_id: int,
    payload: NoteReorder,
    _admin: str = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> Note:
    note = get_note_or_404(db, note_id)
    note.display_order = payload.display_order
    note.updated_at = datetime.utcnow()
    add_history(db, note.id, "reordered", None, str(payload.display_order))
    db.commit()
    db.refresh(note)
    return note


@router.get("/{note_id}/history", response_model=list[NoteHistoryOut])
def get_note_history(
    note_id: int,
    _admin: str = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> list[NoteHistory]:
    get_note_or_404(db, note_id)
    statement = (
        select(NoteHistory)
        .where(NoteHistory.note_id == note_id)
        .order_by(NoteHistory.created_at.desc())
    )
    return list(db.scalars(statement))
