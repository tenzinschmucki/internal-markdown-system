import { useEffect, useMemo, useState } from "react";

import {
  archiveNote,
  createFolder,
  createNote,
  deleteFolder,
  getFolderTree,
  getMe,
  getNote,
  listNotes,
  login,
  moveFolder,
  moveNote,
  updateFolder,
  updateNote
} from "./api/client";
import { EmptyState } from "./components/EmptyState";
import { FolderExplorer } from "./components/FolderExplorer";
import { LoginForm } from "./components/LoginForm";
import { NoteEditor } from "./components/NoteEditor";
import { NoteList } from "./components/NoteList";
import { ShareLinksPanel } from "./components/ShareLinksPanel";
import { ShareView } from "./components/ShareView";
import type { FolderNode, FolderOption, FolderTree, Note, NoteSummary } from "./types/models";

const TOKEN_KEY = "internalMarkdownSystemToken";

function flattenFolders(folders: FolderNode[], depth = 0): FolderOption[] {
  return folders.flatMap((folder) => [
    { id: folder.id, name: folder.name, depth },
    ...flattenFolders(folder.children, depth + 1)
  ]);
}

function findFolder(folders: FolderNode[], folderId: number | null): FolderNode | null {
  if (folderId === null) {
    return null;
  }
  for (const folder of folders) {
    if (folder.id === folderId) {
      return folder;
    }
    const child = findFolder(folder.children, folderId);
    if (child) {
      return child;
    }
  }
  return null;
}

function getNotesForFolder(tree: FolderTree | null, folderId: number | null): NoteSummary[] {
  if (!tree) {
    return [];
  }
  if (folderId === null) {
    return tree.root_notes;
  }
  return findFolder(tree.folders, folderId)?.notes ?? [];
}

function folderMovePrompt(options: FolderOption[], movingFolderId: number): number | null | undefined {
  const choices = options
    .filter((option) => option.id !== movingFolderId)
    .map((option) => `${option.id}: ${"- ".repeat(option.depth)}${option.name}`)
    .join("\n");
  const answer = window.prompt(`Move to folder id, or leave blank for root:\n${choices}`);
  if (answer === null) {
    return undefined;
  }
  if (answer.trim() === "") {
    return null;
  }
  const parsed = Number(answer);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function Home() {
  return (
    <main className="home-page">
      <section className="home-panel">
        <img src="/note-stack.svg" alt="" className="home-panel__image" />
        <div>
          <p className="eyebrow">Private internal tool</p>
          <h1>Internal Markdown System</h1>
          <p className="muted">Notes stay private unless an admin creates a read-only share link.</p>
          <a className="button-link" href="/admin">
            Admin sign in
          </a>
        </div>
      </section>
    </main>
  );
}

function AdminLayout({ token, onLogout }: { token: string; onLogout: () => void }) {
  const [tree, setTree] = useState<FolderTree | null>(null);
  const [selectedFolderId, setSelectedFolderId] = useState<number | null>(null);
  const [selectedNote, setSelectedNote] = useState<Note | null>(null);
  const [search, setSearch] = useState("");
  const [searchResults, setSearchResults] = useState<NoteSummary[] | null>(null);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  const folderOptions = useMemo(() => [{ id: null, name: "Root notes", depth: 0 }, ...flattenFolders(tree?.folders ?? [])], [tree]);
  const selectedFolder = useMemo(() => findFolder(tree?.folders ?? [], selectedFolderId), [selectedFolderId, tree]);
  const selectedFolderName = selectedFolder?.name ?? "Root notes";
  const visibleNotes = searchResults ?? getNotesForFolder(tree, selectedFolderId);

  async function refreshTree() {
    setTree(await getFolderTree(token));
  }

  useEffect(() => {
    async function load() {
      setIsLoading(true);
      setError("");
      try {
        await refreshTree();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not load notes");
      } finally {
        setIsLoading(false);
      }
    }

    load();
  }, [token]);

  useEffect(() => {
    let ignore = false;
    async function runSearch() {
      if (!search.trim()) {
        setSearchResults(null);
        return;
      }
      try {
        const results = await listNotes(token, search);
        if (!ignore) {
          setSearchResults(results);
        }
      } catch (err) {
        if (!ignore) {
          setError(err instanceof Error ? err.message : "Search failed");
        }
      }
    }

    const timer = window.setTimeout(runSearch, 200);
    return () => {
      ignore = true;
      window.clearTimeout(timer);
    };
  }, [search, token]);

  async function selectNote(noteId: number) {
    setError("");
    try {
      setSelectedNote(await getNote(token, noteId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not open note");
    }
  }

  async function handleCreateFolder(parentId: number | null) {
    const name = window.prompt("Folder name");
    if (!name?.trim()) {
      return;
    }
    await createFolder(token, name.trim(), parentId);
    await refreshTree();
  }

  async function handleRenameFolder(folder: FolderNode) {
    const name = window.prompt("New folder name", folder.name);
    if (!name?.trim() || name.trim() === folder.name) {
      return;
    }
    await updateFolder(token, folder.id, name.trim());
    await refreshTree();
  }

  async function handleMoveFolder(folder: FolderNode) {
    const parentId = folderMovePrompt(folderOptions, folder.id);
    if (parentId === undefined) {
      return;
    }
    await moveFolder(token, folder.id, parentId);
    await refreshTree();
  }

  async function handleDeleteFolder(folder: FolderNode) {
    const ok = window.confirm(`Delete "${folder.name}"? Notes inside it will be archived.`);
    if (!ok) {
      return;
    }
    await deleteFolder(token, folder.id);
    if (selectedFolderId === folder.id) {
      setSelectedFolderId(null);
    }
    await refreshTree();
  }

  async function handleCreateNote() {
    const title = window.prompt("Note title");
    if (!title?.trim()) {
      return;
    }
    const note = await createNote(token, selectedFolderId, title.trim());
    setSelectedNote(note);
    await refreshTree();
  }

  async function handleArchiveNote(note: NoteSummary) {
    const ok = window.confirm(`Archive "${note.title}"?`);
    if (!ok) {
      return;
    }
    await archiveNote(token, note.id);
    if (selectedNote?.id === note.id) {
      setSelectedNote(null);
    }
    await refreshTree();
  }

  async function handleSaveNote(noteId: number, title: string, markdownContent: string) {
    const note = await updateNote(token, noteId, title, markdownContent);
    setSelectedNote(note);
    await refreshTree();
  }

  async function handleMoveNote(noteId: number, folderId: number | null) {
    const note = await moveNote(token, noteId, folderId);
    setSelectedNote(note);
    setSelectedFolderId(folderId);
    await refreshTree();
  }

  if (isLoading) {
    return <main className="admin-shell">Loading notes...</main>;
  }

  return (
    <main className="admin-shell">
      <header className="topbar">
        <div>
          <p className="eyebrow">Admin workspace</p>
          <h1>Internal Markdown System</h1>
        </div>
        <button type="button" onClick={onLogout}>
          Sign out
        </button>
      </header>
      {error && <p className="form-error">{error}</p>}
      <div className="admin-grid">
        <aside className="sidebar">
          <FolderExplorer
            folders={tree?.folders ?? []}
            selectedFolderId={selectedFolderId}
            onSelectFolder={(folderId) => {
              setSelectedFolderId(folderId);
              setSelectedNote(null);
              setSearch("");
            }}
            onCreateFolder={handleCreateFolder}
            onRenameFolder={handleRenameFolder}
            onMoveFolder={handleMoveFolder}
            onDeleteFolder={handleDeleteFolder}
          />
          <ShareLinksPanel
            token={token}
            selectedNote={selectedNote}
            selectedFolderId={selectedFolderId}
            selectedFolderName={selectedFolderName}
          />
        </aside>
        <NoteList
          notes={visibleNotes}
          selectedNoteId={selectedNote?.id ?? null}
          search={search}
          onSearchChange={setSearch}
          onSelectNote={selectNote}
          onCreateNote={handleCreateNote}
          onArchiveNote={handleArchiveNote}
        />
        <NoteEditor note={selectedNote} folderOptions={folderOptions} onSave={handleSaveNote} onMove={handleMoveNote} />
      </div>
    </main>
  );
}

export default function App() {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [isCheckingToken, setIsCheckingToken] = useState(Boolean(token));
  const path = window.location.pathname;
  const shareMatch = path.match(/^\/share\/([^/]+)/);

  useEffect(() => {
    async function verifyToken() {
      if (!token) {
        setIsCheckingToken(false);
        return;
      }
      try {
        await getMe(token);
      } catch {
        localStorage.removeItem(TOKEN_KEY);
        setToken(null);
      } finally {
        setIsCheckingToken(false);
      }
    }

    verifyToken();
  }, [token]);

  if (shareMatch) {
    return <ShareView token={shareMatch[1]} />;
  }

  if (path !== "/admin") {
    return <Home />;
  }

  if (isCheckingToken) {
    return <main className="auth-page">Checking session...</main>;
  }

  if (!token) {
    return (
      <LoginForm
        onLogin={async (username, password) => {
          const response = await login(username, password);
          localStorage.setItem(TOKEN_KEY, response.access_token);
          setToken(response.access_token);
        }}
      />
    );
  }

  return (
    <AdminLayout
      token={token}
      onLogout={() => {
        localStorage.removeItem(TOKEN_KEY);
        setToken(null);
      }}
    />
  );
}
