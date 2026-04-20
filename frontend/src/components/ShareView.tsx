import { useEffect, useState } from "react";

import { getPublicShare, getPublicSharedNote } from "../api/client";
import { EmptyState } from "./EmptyState";
import { MarkdownPreview } from "./MarkdownPreview";
import type { FolderNode, Note, NoteSummary, PublicShare } from "../types/models";

type ShareViewProps = {
  token: string;
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(new Date(value));
}

function firstNote(folder: FolderNode | null): NoteSummary | null {
  if (!folder) {
    return null;
  }
  if (folder.notes.length > 0) {
    return folder.notes[0];
  }
  for (const child of folder.children) {
    const found = firstNote(child);
    if (found) {
      return found;
    }
  }
  return null;
}

function PublicFolderTree({
  folder,
  selectedNoteId,
  onSelectNote,
  depth = 0
}: {
  folder: FolderNode;
  selectedNoteId: number | null;
  onSelectNote: (noteId: number) => void;
  depth?: number;
}) {
  return (
    <div className="public-folder">
      <p className="public-folder__name" style={{ paddingLeft: `${depth * 12}px` }}>
        {folder.name}
      </p>
      {folder.notes.map((note) => (
        <button
          key={note.id}
          type="button"
          className={`public-note-link ${selectedNoteId === note.id ? "is-selected" : ""}`}
          style={{ paddingLeft: `${depth * 12 + 16}px` }}
          onClick={() => onSelectNote(note.id)}
        >
          <span>{note.title}</span>
          <small>{formatDate(note.updated_at)}</small>
        </button>
      ))}
      {folder.children.map((child) => (
        <PublicFolderTree
          key={child.id}
          folder={child}
          selectedNoteId={selectedNoteId}
          onSelectNote={onSelectNote}
          depth={depth + 1}
        />
      ))}
    </div>
  );
}

export function ShareView({ token }: ShareViewProps) {
  const [share, setShare] = useState<PublicShare | null>(null);
  const [selectedNote, setSelectedNote] = useState<Note | null>(null);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function loadShare() {
      setIsLoading(true);
      setError("");
      try {
        const payload = await getPublicShare(token);
        setShare(payload);
        if (payload.note) {
          setSelectedNote(payload.note);
        } else {
          const first = firstNote(payload.folder);
          if (first) {
            setSelectedNote(await getPublicSharedNote(token, first.id));
          }
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "This share link is not available.");
      } finally {
        setIsLoading(false);
      }
    }

    loadShare();
  }, [token]);

  async function openNote(noteId: number) {
    setError("");
    try {
      setSelectedNote(await getPublicSharedNote(token, noteId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not open note");
    }
  }

  if (isLoading) {
    return <main className="public-page">Loading shared notes...</main>;
  }

  if (error && !share) {
    return (
      <main className="public-page">
        <EmptyState title="Share link unavailable" message={error} />
      </main>
    );
  }

  return (
    <main className="public-page">
      <header className="public-header">
        <div>
          <p className="eyebrow">Read-only share</p>
          <h1>{share?.token_name ?? "Shared note"}</h1>
        </div>
        {share?.expires_at && <p className="muted">Expires {formatDate(share.expires_at)}</p>}
      </header>
      {error && <p className="form-error">{error}</p>}
      <div className={share?.target_type === "folder" ? "public-layout" : "public-layout public-layout--single"}>
        {share?.target_type === "folder" && share.folder && (
          <aside className="public-sidebar">
            <PublicFolderTree folder={share.folder} selectedNoteId={selectedNote?.id ?? null} onSelectNote={openNote} />
          </aside>
        )}
        <section className="public-note">
          {selectedNote ? (
            <>
              <div className="public-note__header">
                <h2>{selectedNote.title}</h2>
                <p className="muted">Last updated {formatDate(selectedNote.updated_at)}</p>
              </div>
              <MarkdownPreview content={selectedNote.markdown_content} />
            </>
          ) : (
            <EmptyState title="No note selected" message="Choose a note from the shared folder." />
          )}
        </section>
      </div>
    </main>
  );
}
