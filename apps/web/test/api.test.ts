import { describe, expect, it, vi, afterEach } from 'vitest';

import { api, ApiError } from '../src/lib/api';

/**
 * A6: fetchApi unwraps the { data, serverNow } envelope on success and builds
 * an ApiError from the { error: { code, message } } envelope on failure.
 */
describe('api fetchApi envelope', () => {
  afterEach(() => vi.restoreAllMocks());

  function mockFetch(response: { status?: number; body: unknown }) {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(JSON.stringify(response.body), {
          status: response.status ?? 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
    );
  }

  it('returns body.data, not the envelope', async () => {
    mockFetch({ body: { data: { session: null }, serverNow: '2026-12-17T00:00:00Z' } });
    const session = await api.focus.getActive();
    expect(session).toEqual({ session: null });
  });

  it('tolerates a bare payload (no envelope) and returns it as-is', async () => {
    mockFetch({ body: { ok: true } });
    const out = await api.auth.logout();
    expect(out).toEqual({ ok: true });
  });

  it('throws ApiError with code and message from the error envelope', async () => {
    mockFetch({
      status: 409,
      body: { error: { code: 'EMAIL_TAKEN', message: 'An account with that email already exists.' } },
    });
    await expect(api.auth.register({ email: 'a@b.c', username: 'x', password: 'y', timezone: 'UTC' }))
      .rejects.toMatchObject({ code: 'EMAIL_TAKEN', status: 409 });
  });

  it('ApiError instances carry name and details', async () => {
    mockFetch({ status: 400, body: { error: { code: 'VALIDATION_FAILED', message: 'bad input' } } });
    try {
      await api.focus.start({ focusMinutes: 25, breakMinutes: 5, roomId: null }, 'key-1');
      expect.unreachable('expected ApiError');
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError);
      expect((err as ApiError).name).toBe('ApiError');
      expect((err as ApiError).code).toBe('VALIDATION_FAILED');
    }
  });
});
