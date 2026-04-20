from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class NoteSummaryOut(BaseModel):
    id: int
    folder_id: int | None = None
    title: str
    slug: str | None = None
    display_order: int
    is_archived: bool
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class NoteOut(NoteSummaryOut):
    markdown_content: str


class NoteCreate(BaseModel):
    folder_id: int | None = None
    title: str = Field(min_length=1, max_length=240)
    slug: str | None = Field(default=None, max_length=260)
    markdown_content: str = ""
    display_order: int = 0


class NoteUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=240)
    slug: str | None = Field(default=None, max_length=260)
    markdown_content: str | None = None


class NoteMove(BaseModel):
    folder_id: int | None = None


class NoteReorder(BaseModel):
    display_order: int
