# internal-markdown-system

A beginner-friendly private Markdown notes app for one admin owner and many read-only viewers. It uses a React + TypeScript frontend, a FastAPI backend, and SQLite persistence. The whole app can be served by one Python process on an internal network.

## What is included

- Admin-only `/admin` area with username/password login from environment variables.
- Private `/` landing page that does not expose notes.
- Read-only `/share/<token>` viewer pages.
- Nested folders and root-level notes.
- Create, rename, move, and delete folders.
- Create, rename, edit, archive, and move notes.
- Split Markdown editor with source and rendered preview.
- Basic search across note title and content.
- Share links for one note or one folder with child folders.
- Share link names, expiry, revoke, delete, last used timestamp, and use count.
- Automatic note history events for create, edit, move, reorder, and archive.

## Recommended structure

```text
backend/
  app/
    api/
      auth.py
      folders.py
      notes.py
      public_share.py
      share_links.py
      router.py
    core/
      config.py
      security.py
    db/
      base.py
      init_db.py
      session.py
    models/
      folder.py
      note.py
      note_history.py
      share_link.py
    schemas/
      auth.py
      folder.py
      note.py
      note_history.py
      share_link.py
    main.py
frontend/
  src/
    api/client.ts
    components/
    styles/app.css
    types/models.ts
run.py
requirements.txt
```

## Data models

`Folder`

- `id`, `parent_id`, `name`, `display_order`
- `created_at`, `updated_at`

`Note`

- `id`, `folder_id`, `title`, `slug`
- `markdown_content`, `display_order`, `is_archived`
- `created_at`, `updated_at`

`ShareLink`

- `id`, `token`, `name`
- `target_type`: `note` or `folder`
- `note_id`, `folder_id`
- `expires_at`, `revoked_at`, `created_at`
- `last_used_at`, `use_count`

`NoteHistory`

- `id`, `note_id`, `action`
- `old_value`, `new_value`, `created_at`

## API routes

Auth:

- `POST /api/auth/login`
- `GET /api/auth/me`

Folders:

- `GET /api/folders/tree`
- `POST /api/folders`
- `PUT /api/folders/{folder_id}`
- `DELETE /api/folders/{folder_id}`
- `POST /api/folders/{folder_id}/move`
- `POST /api/folders/{folder_id}/reorder`

Notes:

- `GET /api/notes`
- `GET /api/notes/{note_id}`
- `POST /api/notes`
- `PUT /api/notes/{note_id}`
- `DELETE /api/notes/{note_id}`
- `POST /api/notes/{note_id}/move`
- `POST /api/notes/{note_id}/reorder`
- `GET /api/notes/{note_id}/history`

Share links:

- `GET /api/share-links`
- `POST /api/share-links`
- `POST /api/share-links/{link_id}/revoke`
- `DELETE /api/share-links/{link_id}`

Public share:

- `GET /api/share/{token}`
- `GET /api/share/{token}/notes/{note_id}`

## Frontend components

- `App`: route selection for `/`, `/admin`, and `/share/<token>`.
- `LoginForm`: admin login form.
- `FolderExplorer`: nested admin folder tree.
- `NoteList`: note list with updated timestamps and search field.
- `NoteEditor`: title input, folder move selector, save button, edit/preview/split modes.
- `MarkdownPreview`: safe Markdown rendering with `react-markdown` and `remark-gfm`.
- `ShareLinksPanel`: create, revoke, delete, and copy share links.
- `ShareView`: public read-only note/folder viewer.
- `EmptyState`: small reusable empty/error state.

## Environment variables

Copy `.env.example` to `.env` and change the secrets before hosting.

```bash
ADMIN_USERNAME=admin
ADMIN_PASSWORD=change-me
SECRET_KEY=replace-with-a-long-random-secret
TOKEN_EXPIRE_MINUTES=720
DATABASE_URL=sqlite:///./internal_markdown.db
```

## Fresh install

Create and activate a Python environment:

```bash
python3 -m venv .venv
source .venv/bin/activate
python3 -m pip install -r requirements.txt
```

Install and build the frontend:

```bash
cd frontend
npm install
npm run build
cd ..
```

Start the app locally:

```bash
python3 run.py
```

Open:

- Admin: `http://127.0.0.1:8000/admin`
- Private landing page: `http://127.0.0.1:8000/`
- Share links: created inside the admin UI

## Internal network hosting

Build the frontend first, then run:

```bash
python3 run.py --network
```

Internal users can open:

```text
http://INTERNAL-IP:8000
```

Only admins can manage notes at `/admin`. Viewers need a valid `/share/<token>` link. Expired or revoked links stop working.

## Step-by-step implementation order

1. Create SQLAlchemy models and SQLite setup.
2. Add Pydantic schemas for request and response data.
3. Add single-admin login and bearer token auth.
4. Add folder tree and folder management APIs.
5. Add note CRUD, archive, move, reorder, and history APIs.
6. Add share link management APIs.
7. Add public read-only share APIs.
8. Build admin login and authenticated workspace.
9. Build folder explorer and note list.
10. Build Markdown editor and rendered preview.
11. Build share link management.
12. Build public read-only share pages.
13. Build React and serve it from FastAPI.
14. Verify against a fresh empty SQLite database.

## Future connection with internal-kanban-board

- Keep note IDs stable and link to notes by `note_id` from kanban tasks.
- Add an admin API route such as `GET /api/notes/{note_id}/link-info` for kanban task metadata.
- Store a `markdown_note_id` nullable field on kanban tasks later.
- Allow kanban task descriptions to include internal note references such as `note:123`.
- Create share links from kanban when a task needs a read-only note reference.
- Add a cross-app config value for the Markdown system base URL.
- Keep public access token-based; do not make kanban links browse all notes.

## Notes for v1

- This is intentionally not collaborative and has no real-time sync.
- Folder deletion archives notes inside the folder tree before deleting folders.
- Note deletion is implemented as archive so accidental loss is less likely.
- Raw HTML is not enabled in Markdown rendering.
