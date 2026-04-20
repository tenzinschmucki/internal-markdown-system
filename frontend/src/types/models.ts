export type NoteSummary = {
  id: number;
  folder_id: number | null;
  title: string;
  slug: string | null;
  display_order: number;
  is_archived: boolean;
  created_at: string;
  updated_at: string;
};

export type Note = NoteSummary & {
  markdown_content: string;
};

export type FolderNode = {
  id: number;
  parent_id: number | null;
  name: string;
  display_order: number;
  created_at: string;
  updated_at: string;
  children: FolderNode[];
  notes: NoteSummary[];
};

export type FolderTree = {
  folders: FolderNode[];
  root_notes: NoteSummary[];
};

export type ShareTargetType = "note" | "folder";

export type ShareLink = {
  id: number;
  token: string;
  name: string;
  target_type: ShareTargetType;
  note_id: number | null;
  folder_id: number | null;
  expires_at: string | null;
  revoked_at: string | null;
  created_at: string;
  last_used_at: string | null;
  use_count: number;
  is_active: boolean;
};

export type PublicShare = {
  token_name: string;
  target_type: ShareTargetType;
  note: Note | null;
  folder: FolderNode | null;
  expires_at: string | null;
};

export type FolderOption = {
  id: number | null;
  name: string;
  depth: number;
};
