import type { NoteSummary } from "../types/models";

type NoteListProps = {
  notes: NoteSummary[];
  selectedNoteId: number | null;
  search: string;
  onSearchChange: (value: string) => void;
  onSelectNote: (noteId: number) => void;
  onCreateNote: () => void;
  onArchiveNote: (note: NoteSummary) => void;
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(new Date(value));
}

export function NoteList({
  notes,
  selectedNoteId,
  search,
  onSearchChange,
  onSelectNote,
  onCreateNote,
  onArchiveNote
}: NoteListProps) {
  return (
    <section className="note-list-panel">
      <div className="section-heading">
        <h2>Notes</h2>
        <button type="button" onClick={onCreateNote}>
          New note
        </button>
      </div>
      <input
        className="search-input"
        value={search}
        onChange={(event) => onSearchChange(event.target.value)}
        placeholder="Search title or content"
      />
      <div className="note-list">
        {notes.length === 0 ? (
          <p className="muted padded">No notes here yet.</p>
        ) : (
          notes.map((note) => (
            <div key={note.id} className={`note-list-item ${selectedNoteId === note.id ? "is-selected" : ""}`}>
              <button type="button" onClick={() => onSelectNote(note.id)}>
                <span>{note.title}</span>
                <small>Updated {formatDate(note.updated_at)}</small>
              </button>
              <button type="button" className="subtle-danger" onClick={() => onArchiveNote(note)}>
                Archive
              </button>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
