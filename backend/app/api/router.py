from fastapi import APIRouter

from backend.app.api import auth, folders, notes, public_share, share_links


api_router = APIRouter(prefix="/api")
api_router.include_router(auth.router)
api_router.include_router(folders.router)
api_router.include_router(notes.router)
api_router.include_router(share_links.router)
api_router.include_router(public_share.router)
