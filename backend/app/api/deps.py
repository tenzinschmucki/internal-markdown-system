from fastapi import Depends
from sqlalchemy.orm import Session

from backend.app.core.security import get_current_admin
from backend.app.db.session import get_db


DbSession = Depends(get_db)
AdminUser = Depends(get_current_admin)
