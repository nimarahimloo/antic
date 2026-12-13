export type WorkspaceTab = "chat" | "images" | "memory" | "audio";

export type PendingAttachment = {
  key: string;
  file: File;
  preview?: string;
};

export const ACCEPTED_WORKSPACE_FILE_TYPES =
  "image/jpeg,image/png,image/webp,image/gif,text/plain,text/markdown,text/csv,application/pdf,application/json";

export const ACCEPTED_WORKSPACE_FILE_MIME_TYPES = new Set(
  ACCEPTED_WORKSPACE_FILE_TYPES.split(","),
);

export const MAX_WORKSPACE_FILE_SIZE = 12 * 1024 * 1024;
