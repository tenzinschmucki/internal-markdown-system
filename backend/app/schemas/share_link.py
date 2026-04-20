from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

from backend.app.schemas.folder import FolderNode
from backend.app.schemas.note import NoteOut


ShareTargetType = Literal["note", "folder"]


class ShareLinkCreate(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    target_type: ShareTargetType
    note_id: int | None = None
    folder_id: int | None = None
    expires_at: datetime | None = None


class ShareLinkOut(BaseModel):
    id: int
    token: str
    name: str
    target_type: str
    note_id: int | None = None
    folder_id: int | None = None
    expires_at: datetime | None = None
    revoked_at: datetime | None = None
    created_at: datetime
    last_used_at: datetime | None = None
    use_count: int
    is_active: bool


class PublicShareResponse(BaseModel):
    token_name: str
    target_type: str
    note: NoteOut | None = None
    folder: FolderNode | None = None
    expires_at: datetime | None = None
