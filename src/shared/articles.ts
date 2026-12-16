export const VIEW_COOLDOWN_MS = 30 * 60 * 1000;
export const ALL_CATEGORY = '全部';

export const ARTICLE_OVERRIDE_ACTIONS = ['pin', 'unpin', 'delete', 'restore'] as const;
export type ArticleOverrideAction = (typeof ARTICLE_OVERRIDE_ACTIONS)[number];

export interface ArticleOverrides {
  pinned: string[];
  deleted: string[];
}

export function isArticleOverrideAction(action: string): action is ArticleOverrideAction {
  return (ARTICLE_OVERRIDE_ACTIONS as readonly string[]).includes(action);
}
