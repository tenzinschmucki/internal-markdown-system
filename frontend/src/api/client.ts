import type { FolderNode, FolderTree, Note, NoteSummary, PublicShare, ShareLink, ShareTargetType } from "../types/models";

const API_BASE = "/api";

type RequestOptions = RequestInit & {
  token?: string | null;
};

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has("Content-Type") && options.body) {
    headers.set("Content-Type", "application/json");
  }
  if (options.token) {
    headers.set("Authorization", `Bearer ${options.token}`);
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers
  });

  if (response.status === 204) {
    return undefined as T;
  }

  const text = await response.text();
  const data = text ? JSON.parse(text) : null;
  if (!response.ok) {
    const detail = typeof data?.detail === "string" ? data.detail : "Request failed";
    throw new ApiError(response.status, detail);
  }
  return data as T;
}

export async function login(username: string, password: string) {
  return request<{ access_token: string; token_type: string; username: string }>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ username, password })
  });
}

export async function getMe(token: string) {
  return request<{ username: string }>("/auth/me", { token });
}

export async function getFolderTree(token: string): Promise<FolderTree> {
  return request<FolderTree>("/folders/tree", { token });
}

export async function createFolder(token: string, name: string, parent_id: number | null) {
  return request<FolderNode>("/folders", {
    method: "POST",
    token,
    body: JSON.stringify({ name, parent_id })
  });
}

export async function updateFolder(token: string, folderId: number, name: string) {
  return request<FolderNode>(`/folders/${folderId}`, {
    method: "PUT",
    token,
    body: JSON.stringify({ name })
  });
}

export async function deleteFolder(token: string, folderId: number) {
  return request<void>(`/folders/${folderId}`, { method: "DELETE", token });
}

export async function moveFolder(token: string, folderId: number, parentId: number | null) {
  return request<FolderNode>(`/folders/${folderId}/move`, {
    method: "POST",
    token,
    body: JSON.stringify({ parent_id: parentId })
  });
}

export async function listNotes(token: string, q?: string): Promise<NoteSummary[]> {
  const query = q ? `?q=${encodeURIComponent(q)}` : "";
  return request<NoteSummary[]>(`/notes${query}`, { token });
}

export async function getNote(token: string, noteId: number): Promise<Note> {
  return request<Note>(`/notes/${noteId}`, { token });
}

export async function createNote(token: string, folderId: number | null, title: string): Promise<Note> {
  return request<Note>("/notes", {
    method: "POST",
    token,
    body: JSON.stringify({
      folder_id: folderId,
      title,
      markdown_content: `# ${title}\n\nStart writing here.`
    })
  });
}

export async function updateNote(token: string, noteId: number, title: string, markdownContent: string): Promise<Note> {
  return request<Note>(`/notes/${noteId}`, {
    method: "PUT",
    token,
    body: JSON.stringify({ title, markdown_content: markdownContent })
  });
}

export async function archiveNote(token: string, noteId: number) {
  return request<void>(`/notes/${noteId}`, { method: "DELETE", token });
}

export async function moveNote(token: string, noteId: number, folderId: number | null) {
  return request<Note>(`/notes/${noteId}/move`, {
    method: "POST",
    token,
    body: JSON.stringify({ folder_id: folderId })
  });
}

export async function listShareLinks(token: string): Promise<ShareLink[]> {
  return request<ShareLink[]>("/share-links", { token });
}

export async function createShareLink(
  token: string,
  payload: {
    name: string;
    target_type: ShareTargetType;
    note_id?: number | null;
    folder_id?: number | null;
    expires_at?: string | null;
  }
): Promise<ShareLink> {
  return request<ShareLink>("/share-links", {
    method: "POST",
    token,
    body: JSON.stringify(payload)
  });
}

export async function revokeShareLink(token: string, linkId: number): Promise<ShareLink> {
  return request<ShareLink>(`/share-links/${linkId}/revoke`, { method: "POST", token });
}

export async function deleteShareLink(token: string, linkId: number) {
  return request<void>(`/share-links/${linkId}`, { method: "DELETE", token });
}

export async function getPublicShare(token: string): Promise<PublicShare> {
  return request<PublicShare>(`/share/${token}`);
}

export async function getPublicSharedNote(token: string, noteId: number): Promise<Note> {
  return request<Note>(`/share/${token}/notes/${noteId}`);
}
