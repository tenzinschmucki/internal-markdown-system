from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.app.core.security import get_current_admin
from backend.app.db.session import get_db
from backend.app.models.folder import Folder
from backend.app.models.note import Note
from backend.app.schemas.folder import (
    FolderCreate,
    FolderMove,
    FolderNode,
    FolderOut,
    FolderReorder,
    FolderTreeResponse,
    FolderUpdate,
)
from backend.app.schemas.note import NoteSummaryOut


router = APIRouter(prefix="/folders", tags=["folders"])


def _note_summary(note: Note) -> NoteSummaryOut:
    return NoteSummaryOut.model_validate(note)


def build_folder_tree(db: Session) -> FolderTreeResponse:
    folders = list(db.scalars(select(Folder).order_by(Folder.display_order, Folder.name)))
    notes = list(
        db.scalars(
            select(Note)
            .where(Note.is_archived.is_(False))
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

    root_nodes: list[FolderNode] = []
    for folder in folders:
        node = nodes[folder.id]
        if folder.parent_id and folder.parent_id in nodes:
            nodes[folder.parent_id].children.append(node)
        else:
            root_nodes.append(node)

    root_notes: list[NoteSummaryOut] = []
    for note in notes:
        summary = _note_summary(note)
        if note.folder_id and note.folder_id in nodes:
            nodes[note.folder_id].notes.append(summary)
        elif note.folder_id is None:
            root_notes.append(summary)

    return FolderTreeResponse(folders=root_nodes, root_notes=root_notes)


def get_folder_or_404(db: Session, folder_id: int) -> Folder:
    folder = db.get(Folder, folder_id)
    if folder is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Folder not found")
    return folder


def collect_descendant_folder_ids(db: Session, folder_id: int) -> set[int]:
    all_folders = list(db.scalars(select(Folder)))
    children_by_parent: dict[int | None, list[Folder]] = {}
    for folder in all_folders:
        children_by_parent.setdefault(folder.parent_id, []).append(folder)

    found: set[int] = set()

    def walk(current_id: int) -> None:
        found.add(current_id)
        for child in children_by_parent.get(current_id, []):
            walk(child.id)

    walk(folder_id)
    return found


@router.get("/tree", response_model=FolderTreeResponse)
def get_tree(
    _admin: str = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> FolderTreeResponse:
    return build_folder_tree(db)


@router.post("", response_model=FolderOut, status_code=status.HTTP_201_CREATED)
def create_folder(
    payload: FolderCreate,
    _admin: str = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> Folder:
    if payload.parent_id is not None:
        get_folder_or_404(db, payload.parent_id)

    folder = Folder(
        parent_id=payload.parent_id,
        name=payload.name.strip(),
        display_order=payload.display_order,
    )
    db.add(folder)
    db.commit()
    db.refresh(folder)
    return folder


@router.put("/{folder_id}", response_model=FolderOut)
def update_folder(
    folder_id: int,
    payload: FolderUpdate,
    _admin: str = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> Folder:
    folder = get_folder_or_404(db, folder_id)
    if payload.name is not None:
        folder.name = payload.name.strip()
    if payload.display_order is not None:
        folder.display_order = payload.display_order
    folder.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(folder)
    return folder


@router.delete("/{folder_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_folder(
    folder_id: int,
    _admin: str = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> None:
    folder = get_folder_or_404(db, folder_id)
    folder_ids = collect_descendant_folder_ids(db, folder.id)
    notes = db.scalars(select(Note).where(Note.folder_id.in_(folder_ids))).all()
    for note in notes:
        note.is_archived = True
        note.updated_at = datetime.utcnow()
    db.delete(folder)
    db.commit()


@router.post("/{folder_id}/move", response_model=FolderOut)
def move_folder(
    folder_id: int,
    payload: FolderMove,
    _admin: str = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> Folder:
    folder = get_folder_or_404(db, folder_id)
    if payload.parent_id is not None:
        get_folder_or_404(db, payload.parent_id)
        if payload.parent_id in collect_descendant_folder_ids(db, folder.id):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="A folder cannot be moved into itself or a child folder",
            )

    folder.parent_id = payload.parent_id
    folder.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(folder)
    return folder


@router.post("/{folder_id}/reorder", response_model=FolderOut)
def reorder_folder(
    folder_id: int,
    payload: FolderReorder,
    _admin: str = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> Folder:
    folder = get_folder_or_404(db, folder_id)
    folder.display_order = payload.display_order
    folder.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(folder)
    return folder
