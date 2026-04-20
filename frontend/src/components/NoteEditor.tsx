import { useEffect, useMemo, useState } from "react";

import { MarkdownPreview } from "./MarkdownPreview";
import type { FolderOption, Note } from "../types/models";

type NoteEditorProps = {
  note: Note | null;
  folderOptions: FolderOption[];
  onSave: (noteId: number, title: string, markdownContent: string) => Promise<void>;
  onMove: (noteId: number, folderId: number | null) => Promise<void>;
};

type EditorMode = "edit" | "preview" | "split";

function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(new Date(value));
}

export function NoteEditor({ note, folderOptions, onSave, onMove }: NoteEditorProps) {
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [mode, setMode] = useState<EditorMode>("split");
  const [isSaving, setIsSaving] = useState(false);
  const [isMoving, setIsMoving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setTitle(note?.title ?? "");
    setContent(note?.markdown_content ?? "");
    setError("");
  }, [note]);

  const isDirty = useMemo(() => {
    if (!note) {
      return false;
    }
    return title !== note.title || content !== note.markdown_content;
  }, [content, note, title]);

  if (!note) {
    return (
      <section className="editor-empty">
        <h2>Choose or create a note</h2>
        <p className="muted">Your Markdown source and rendered preview will appear here.</p>
      </section>
    );
  }

  async function handleSave() {
    if (!note) {
      return;
    }
    setIsSaving(true);
    setError("");
    try {
      await onSave(note.id, title, content);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save note");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleMove(folderId: string) {
    if (!note) {
      return;
    }
    setIsMoving(true);
    setError("");
    try {
      const nextFolderId = folderId === "" ? null : Number(folderId);
      await onMove(note.id, nextFolderId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not move note");
    } finally {
      setIsMoving(false);
    }
  }

  return (
    <section className="note-editor">
      <header className="note-header">
        <div>
          <input className="title-input" value={title} onChange={(event) => setTitle(event.target.value)} />
          <p className="muted">Last updated {formatDate(note.updated_at)}</p>
        </div>
        <div className="note-header__actions">
          <select value={note.folder_id ?? ""} onChange={(event) => handleMove(event.target.value)} disabled={isMoving}>
            {folderOptions.map((option) => (
              <option key={option.id ?? "root"} value={option.id ?? ""}>
                {"- ".repeat(option.depth)}
                {option.name}
              </option>
            ))}
          </select>
          <div className="segmented-control" aria-label="Editor mode">
            {(["edit", "preview", "split"] as EditorMode[]).map((item) => (
              <button
                key={item}
                type="button"
                className={mode === item ? "is-selected" : ""}
                onClick={() => setMode(item)}
              >
                {item[0].toUpperCase() + item.slice(1)}
              </button>
            ))}
          </div>
          <button type="button" onClick={handleSave} disabled={!isDirty || isSaving}>
            {isSaving ? "Saving..." : isDirty ? "Save changes" : "Saved"}
          </button>
        </div>
      </header>
      {error && <p className="form-error">{error}</p>}
      {isDirty && <p className="unsaved">Unsaved changes</p>}
      <div className={`editor-grid editor-grid--${mode}`}>
        {(mode === "edit" || mode === "split") && (
          <textarea
            className="markdown-input"
            value={content}
            onChange={(event) => setContent(event.target.value)}
            spellCheck="true"
          />
        )}
        {(mode === "preview" || mode === "split") && <MarkdownPreview content={content} />}
      </div>
    </section>
  );
}
