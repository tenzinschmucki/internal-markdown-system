from datetime import datetime

from pydantic import BaseModel, ConfigDict


class NoteHistoryOut(BaseModel):
    id: int
    note_id: int
    action: str
    old_value: str | None = None
    new_value: str | None = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
