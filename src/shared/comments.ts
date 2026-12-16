export const MAX_COMMENT_LENGTH = 1000;

export interface CommentReplyDTO {
  id: string;
  author: string;
  replyTo?: string;
  body: string;
  isAdmin?: boolean;
  time: string;
}

export interface CommentDTO {
  id: string;
  author: string;
  body: string;
  isAdmin?: boolean;
  isPinned?: boolean;
  time: string;
  replies: CommentReplyDTO[];
}

export function sortCommentsPinnedFirst<T extends { isPinned?: boolean }>(items: T[]): T[] {
  return [...items].sort((a, b) => Number(Boolean(b.isPinned)) - Number(Boolean(a.isPinned)));
}
