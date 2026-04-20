import type { FolderNode } from "../types/models";

type FolderExplorerProps = {
  folders: FolderNode[];
  selectedFolderId: number | null;
  onSelectFolder: (folderId: number | null) => void;
  onCreateFolder: (parentId: number | null) => void;
  onRenameFolder: (folder: FolderNode) => void;
  onMoveFolder: (folder: FolderNode) => void;
  onDeleteFolder: (folder: FolderNode) => void;
};

type FolderTreeItemProps = FolderExplorerProps & {
  folder: FolderNode;
  depth: number;
};

function FolderTreeItem(props: FolderTreeItemProps) {
  const { folder, depth, selectedFolderId, onSelectFolder, onCreateFolder, onRenameFolder, onMoveFolder, onDeleteFolder } =
    props;
  const isSelected = selectedFolderId === folder.id;

  return (
    <li>
      <div className={`folder-row ${isSelected ? "is-selected" : ""}`} style={{ paddingLeft: `${depth * 14 + 10}px` }}>
        <button className="folder-row__name" type="button" onClick={() => onSelectFolder(folder.id)}>
          {folder.name}
        </button>
        <div className="folder-row__actions">
          <button type="button" onClick={() => onCreateFolder(folder.id)} title="New child folder">
            +
          </button>
          <button type="button" onClick={() => onRenameFolder(folder)} title="Rename folder">
            Rename
          </button>
          <button type="button" onClick={() => onMoveFolder(folder)} title="Move folder">
            Move
          </button>
          <button type="button" onClick={() => onDeleteFolder(folder)} title="Delete folder">
            Delete
          </button>
        </div>
      </div>
      {folder.children.length > 0 && (
        <ul className="folder-tree">
          {folder.children.map((child) => (
            <FolderTreeItem key={child.id} {...props} folder={child} depth={depth + 1} />
          ))}
        </ul>
      )}
    </li>
  );
}

export function FolderExplorer(props: FolderExplorerProps) {
  const { folders, selectedFolderId, onSelectFolder, onCreateFolder } = props;

  return (
    <section className="sidebar-section">
      <div className="section-heading">
        <h2>Folders</h2>
        <button type="button" onClick={() => onCreateFolder(null)}>
          New
        </button>
      </div>
      <button
        type="button"
        className={`root-folder-button ${selectedFolderId === null ? "is-selected" : ""}`}
        onClick={() => onSelectFolder(null)}
      >
        Root notes
      </button>
      <ul className="folder-tree">
        {folders.map((folder) => (
          <FolderTreeItem key={folder.id} {...props} folder={folder} depth={0} />
        ))}
      </ul>
    </section>
  );
}
