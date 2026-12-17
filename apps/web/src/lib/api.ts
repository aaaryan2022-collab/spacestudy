import type {
  RegisterInput,
  LoginInput,
  AuthResponse,
  AuthUser,
  PatchPreferencesInput,
  PatchUserInput,
  RevokeAllInput,
  StartFocusInput,
  FocusSessionView as FocusSession,
  StatsSummary,
  StatsRange,
  HistoryPage,
  Spaceship,
  PatchCustomizationInput,
  Unlock,
  Astronaut,
  PatchAstronautInput,
  PublicProfile,
  EnvironmentTheme,
} from '@spacestudy/contracts';

export type {
  AuthUser,
  FocusSession,
  PublicProfile,
  HistoryPage,
};

// Remove the duplicate export below
// export type { FocusSessionView as FocusSession };
// export type { StartFocusInput };
// export type { StatsSummary };
// export type { StatsRange };
// export type { HistoryPage };
// export type { Spaceship };
// export type { PatchCustomizationInput };
// export type { Unlock };
// export type { Astronaut };
// export type { PatchAstronautInput };
// export type { PublicProfile };
// export type { EnvironmentTheme };

const API_BASE = '/api/v1';

class ApiError extends Error {
  constructor(
    message: string,
    public code: string,
    public status: number,
    public details?: unknown
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function fetchApi<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
    credentials: 'include',
  });

  const body = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new ApiError(
      body?.error?.message ?? body?.message ?? 'Request failed',
      body?.error?.code ?? body?.code ?? 'UNKNOWN_ERROR',
      res.status,
      body
    );
  }

  // Unwrap the { data, serverNow } envelope: callers get the payload directly.
  return (body?.data ?? body) as T;
}

export const api = {
  auth: {
    register: (input: RegisterInput) =>
      fetchApi<{ user: AuthUser; accessToken: string }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify(input),
      }),

    login: (input: LoginInput) =>
      fetchApi<{ user: AuthUser; accessToken: string }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify(input),
      }),

    refresh: () =>
      fetchApi<{ user: AuthUser; accessToken: string }>('/auth/refresh', {
        method: 'POST',
      }),

    logout: () =>
      fetchApi<{ loggedOut: boolean }>('/auth/logout', {
        method: 'POST',
      }),

    me: () => fetchApi<AuthUser>('/auth/me'),

    revokeAll: (input?: RevokeAllInput) =>
      fetchApi<{ revokedAll: boolean }>('/auth/revoke-all', {
        method: 'POST',
        body: JSON.stringify(input ?? {}),
      }),
  },

  user: {
    me: () => fetchApi<AuthUser>('/users/me'),

    patch: (input: PatchUserInput) =>
      fetchApi<{ displayName: string; timezone: string }>('/users/me', {
        method: 'PATCH',
        body: JSON.stringify(input),
      }),

    patchPreferences: (input: PatchPreferencesInput) =>
      fetchApi<{
        displayName: string;
        timezone: string;
        focusMinutes: number;
        breakMinutes: number;
      }>('/users/me/preferences', {
        method: 'PATCH',
        body: JSON.stringify(input),
      }),

    getPublicProfile: (userId: string) =>
      fetchApi<PublicProfile>(`/users/${userId}`),
  },

  spaceship: {
    getMine: () => fetchApi<Spaceship>('/spaceship/me'),

    getById: (spaceshipId: string) => fetchApi<Spaceship>(`/spaceship/${spaceshipId}`),

    patchCustomization: (input: PatchCustomizationInput) =>
      fetchApi<Spaceship>('/spaceship/me/customization', {
        method: 'PATCH',
        body: JSON.stringify(input),
      }),

    getUnlocks: () => fetchApi<{ unlocks: Unlock[] }>('/spaceship/me/unlocks'),
  },

  astronaut: {
    getMine: () => fetchApi<Astronaut>('/astronaut/me'),

    patch: (input: PatchAstronautInput) =>
      fetchApi<Astronaut>('/astronaut/me', {
        method: 'PATCH',
        body: JSON.stringify(input),
      }),
  },

  focus: {
    start: (input: StartFocusInput, idempotencyKey: string) =>
      fetchApi<FocusSession>('/focus/start', {
        method: 'POST',
        body: JSON.stringify(input),
        headers: {
          'Idempotency-Key': idempotencyKey,
        },
      }),

    getActive: () => fetchApi<{ session: FocusSession | null }>('/focus/active'),

    pause: (sessionId: string, version: number) =>
      fetchApi<FocusSession>(`/focus/${sessionId}/pause`, {
        method: 'POST',
        body: JSON.stringify({ version }),
      }),

    resume: (sessionId: string, version: number) =>
      fetchApi<FocusSession>(`/focus/${sessionId}/resume`, {
        method: 'POST',
        body: JSON.stringify({ version }),
      }),

    end: (sessionId: string, version: number) =>
      fetchApi<FocusSession>(`/focus/${sessionId}/end`, {
        method: 'POST',
        body: JSON.stringify({ version }),
      }),

    history: (limit = 20, cursor?: string) =>
      fetchApi<HistoryPage>(`/focus/history?limit=${limit}${cursor ? `&cursor=${cursor}` : ''}`),
  },

  stats: {
    summary: (range: StatsRange = 'week') =>
      fetchApi<StatsSummary>(`/stats/summary?range=${range}`),
  },
};

export { ApiError };
export type { ApiError as ApiErrorType };

export type { StartFocusInput, StatsSummary, StatsRange, Spaceship, PatchCustomizationInput, Unlock, Astronaut, PatchAstronautInput, EnvironmentTheme };