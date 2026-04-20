import { FormEvent, useEffect, useMemo, useState } from "react";

import { createShareLink, deleteShareLink, listShareLinks, revokeShareLink } from "../api/client";
import type { Note, ShareLink, ShareTargetType } from "../types/models";

type ShareLinksPanelProps = {
  token: string;
  selectedNote: Note | null;
  selectedFolderId: number | null;
  selectedFolderName: string;
};

function formatDate(value: string | null) {
  if (!value) {
    return "Never";
  }
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(new Date(value));
}

export function ShareLinksPanel({ token, selectedNote, selectedFolderId, selectedFolderName }: ShareLinksPanelProps) {
  const [links, setLinks] = useState<ShareLink[]>([]);
  const [name, setName] = useState("");
  const [targetType, setTargetType] = useState<ShareTargetType>("note");
  const [expiresAt, setExpiresAt] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const currentTargetLabel = useMemo(() => {
    if (targetType === "note") {
      return selectedNote ? `Note: ${selectedNote.title}` : "Select a note first";
    }
    return selectedFolderId ? `Folder: ${selectedFolderName}` : "Select a folder first";
  }, [selectedFolderId, selectedFolderName, selectedNote, targetType]);

  async function refreshLinks() {
    setIsLoading(true);
    try {
      setLinks(await listShareLinks(token));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load share links");
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    refreshLinks();
  }, [token]);

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const noteId = targetType === "note" ? selectedNote?.id ?? null : null;
    const folderId = targetType === "folder" ? selectedFolderId : null;
    if (!noteId && !folderId) {
      setError("Choose a note or folder before creating a share link.");
      return;
    }

    try {
      await createShareLink(token, {
        name: name.trim() || currentTargetLabel,
        target_type: targetType,
        note_id: noteId,
        folder_id: folderId,
        expires_at: expiresAt ? new Date(expiresAt).toISOString() : null
      });
      setName("");
      setExpiresAt("");
      await refreshLinks();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create share link");
    }
  }

  async function copyLink(link: ShareLink) {
    const url = `${window.location.origin}/share/${link.token}`;
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(url);
    }
  }

  return (
    <section className="share-panel">
      <div className="section-heading">
        <h2>Share links</h2>
        <button type="button" onClick={refreshLinks} disabled={isLoading}>
          Refresh
        </button>
      </div>
      <form className="share-form" onSubmit={handleCreate}>
        <label>
          Link name
          <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Team read-only link" />
        </label>
        <label>
          Target
          <select value={targetType} onChange={(event) => setTargetType(event.target.value as ShareTargetType)}>
            <option value="note">Selected note</option>
            <option value="folder">Selected folder</option>
          </select>
        </label>
        <p className="target-hint">{currentTargetLabel}</p>
        <label>
          Expiry
          <input type="datetime-local" value={expiresAt} onChange={(event) => setExpiresAt(event.target.value)} />
        </label>
        <button type="submit">Create share link</button>
      </form>
      {error && <p className="form-error">{error}</p>}
      <div className="share-link-list">
        {links.length === 0 ? (
          <p className="muted padded">No share links yet.</p>
        ) : (
          links.map((link) => (
            <div key={link.id} className="share-link-row">
              <div>
                <strong>{link.name}</strong>
                <p>
                  {link.target_type} link · {link.use_count} uses · last used {formatDate(link.last_used_at)}
                </p>
                <code>{`${window.location.origin}/share/${link.token}`}</code>
                {!link.is_active && <p className="status-text">Inactive</p>}
              </div>
              <div className="share-link-row__actions">
                <button type="button" onClick={() => copyLink(link)}>
                  Copy
                </button>
                <button type="button" onClick={() => revokeShareLink(token, link.id).then(refreshLinks)} disabled={!link.is_active}>
                  Revoke
                </button>
                <button type="button" className="subtle-danger" onClick={() => deleteShareLink(token, link.id).then(refreshLinks)}>
                  Delete
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
