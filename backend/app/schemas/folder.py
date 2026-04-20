from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from backend.app.schemas.note import NoteSummaryOut


class FolderOut(BaseModel):
    id: int
    parent_id: int | None = None
    name: str
    display_order: int
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class FolderNode(FolderOut):
    children: list["FolderNode"] = Field(default_factory=list)
    notes: list[NoteSummaryOut] = Field(default_factory=list)


class FolderTreeResponse(BaseModel):
    folders: list[FolderNode] = Field(default_factory=list)
    root_notes: list[NoteSummaryOut] = Field(default_factory=list)


class FolderCreate(BaseModel):
    parent_id: int | None = None
    name: str = Field(min_length=1, max_length=200)
    display_order: int = 0


class FolderUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=200)
    display_order: int | None = None


class FolderMove(BaseModel):
    parent_id: int | None = None


class FolderReorder(BaseModel):
    display_order: int
