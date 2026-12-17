/**
 * Single source of truth for every rule the doc marks as server-decided, so the
 * client cannot offer an option the server would reject.
 */

/** FR-04 configurable durations, validated against an allowed set (doc: "5 to 120 minutes"). */
export const FOCUS_MINUTES_OPTIONS = [5, 10, 15, 25, 45, 60, 90, 120] as const;
export const BREAK_MINUTES_OPTIONS = [0, 5, 10, 15, 30] as const;

export const DEFAULT_FOCUS_MINUTES = 25;
export const DEFAULT_BREAK_MINUTES = 5;

/** A session paused longer than this is cancelled by the worker (doc: default 15 minutes). */
export const MAX_PAUSE_MS = 15 * 60 * 1000;

export const MIN_FOCUS_DURATION_S = 300;
export const MAX_FOCUS_DURATION_S = 7200;
export const MAX_BREAK_DURATION_S = 3600;

export const USERNAME_MIN_LENGTH = 3;
export const USERNAME_MAX_LENGTH = 24;
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

export const ACCESS_TOKEN_TTL_S = 15 * 60;
export const REFRESH_TOKEN_TTL_S = 30 * 24 * 60 * 60;

export const MAX_PAGINATION_LIMIT = 100;
export const DEFAULT_PAGINATION_LIMIT = 20;
