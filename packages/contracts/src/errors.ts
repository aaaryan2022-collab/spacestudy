import { ZodError, z } from "zod";

/** Stable machine-readable codes. Clients switch on these, never on the message. */
export const ERROR_CODES = [
  "VALIDATION_FAILED",
  "UNAUTHENTICATED",
  "FORBIDDEN",
  "NOT_FOUND",
  "CONFLICT",
  "RATE_LIMITED",
  "IDEMPOTENCY_KEY_REUSED",
  "INVALID_CREDENTIALS",
  "EMAIL_TAKEN",
  "USERNAME_TAKEN",
  "SESSION_NOT_RUNNING",
  "SESSION_NOT_PAUSED",
  "SESSION_ALREADY_FINISHED",
  "PAUSE_EXPIRED",
  "TOO_MANY_OPEN_SESSIONS",
  "BAD_FOCUS_DURATION",
  "BAD_BREAK_DURATION",
  "UNSUPPORTED_TIMEZONE",
  "INTERNAL",
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];

export const ErrorEnvelopeSchema = z.object({
  error: z.object({
    code: z.enum(ERROR_CODES),
    message: z.string(),
    details: z.unknown().optional(),
  }),
});

export type ErrorEnvelope = z.infer<typeof ErrorEnvelopeSchema>;

/** Thrown by services; the API translates it into an HTTP status and envelope. */
export class ApiError extends Error {
  constructor(
    readonly code: ErrorCode,
    readonly status: number,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export const HTTP_STATUS_FOR_CODE: Record<ErrorCode, number> = {
  VALIDATION_FAILED: 400,
  UNSUPPORTED_TIMEZONE: 400,
  BAD_FOCUS_DURATION: 400,
  BAD_BREAK_DURATION: 400,
  UNAUTHENTICATED: 401,
  INVALID_CREDENTIALS: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  SESSION_NOT_RUNNING: 409,
  SESSION_NOT_PAUSED: 409,
  SESSION_ALREADY_FINISHED: 409,
  PAUSE_EXPIRED: 409,
  TOO_MANY_OPEN_SESSIONS: 409,
  IDEMPOTENCY_KEY_REUSED: 409,
  EMAIL_TAKEN: 409,
  USERNAME_TAKEN: 409,
  RATE_LIMITED: 429,
  INTERNAL: 500,
};

export function apiError(
  code: ErrorCode,
  message: string,
  details?: unknown,
): ApiError {
  return new ApiError(code, HTTP_STATUS_FOR_CODE[code], message, details);
}

/** Issues that name the offending field, so the client can highlight it. */
function zodDetails(err: ZodError): Record<string, string> {
  const details: Record<string, string> = {};
  for (const issue of err.issues) {
    const path = issue.path.join(".") || "body";
    if (!(path in details)) details[path] = issue.message;
  }
  return details;
}

export function errorEnvelope(err: unknown): ErrorEnvelope {
  if (err instanceof ApiError) {
    return {
      error: {
        code: err.code,
        message: err.message,
        ...(err.details === undefined ? {} : { details: err.details }),
      },
    };
  }

  // A bare schema .parse() anywhere in a request path is a client mistake, not a
  // server fault. Without this it would surface as a 500.
  if (err instanceof ZodError) {
    const first = err.issues[0];
    return {
      error: {
        code: "VALIDATION_FAILED",
        message: first ? `${first.path.join(".") || "body"}: ${first.message}` : "Invalid request",
        details: zodDetails(err),
      },
    };
  }

  return {
    error: {
      code: "INTERNAL",
      message: "Something went wrong on our side. Please try again.",
    },
  };
}

/** HTTP status for any thrown value, including ones without an ApiError on them. */
export function statusForError(err: unknown): number {
  if (err instanceof ApiError) return err.status;
  if (err instanceof ZodError) return HTTP_STATUS_FOR_CODE.VALIDATION_FAILED;
  return HTTP_STATUS_FOR_CODE.INTERNAL;
}
