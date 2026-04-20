from pathlib import Path

from fastapi import FastAPI
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from backend.app.api.router import api_router
from backend.app.core.config import settings
from backend.app.db.init_db import init_db


ROOT_DIR = Path(__file__).resolve().parents[2]
FRONTEND_DIST = ROOT_DIR / "frontend" / "dist"
INDEX_HTML = FRONTEND_DIST / "index.html"


app = FastAPI(title=settings.project_name)
app.include_router(api_router)


@app.on_event("startup")
def on_startup() -> None:
    init_db()


if (FRONTEND_DIST / "assets").exists():
    app.mount("/assets", StaticFiles(directory=FRONTEND_DIST / "assets"), name="assets")


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok", "project": settings.project_name}


@app.get("/{full_path:path}", include_in_schema=False)
def serve_frontend(full_path: str):
    if INDEX_HTML.exists():
        return FileResponse(INDEX_HTML)
    return JSONResponse(
        {
            "message": "Frontend build not found. Run `cd frontend && npm install && npm run build`.",
            "admin_path": "/admin",
        }
    )
