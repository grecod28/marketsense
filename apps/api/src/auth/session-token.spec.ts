import { describe, expect, it } from 'vitest';
import {
  createRefreshToken,
  hashRefreshSecret,
  parseRefreshToken,
  refreshTokenMatches,
  rotateRefreshToken,
} from './session-token.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

describe('session-token', () => {
  it('creates a token carrying the session id and stores only the secret hash', () => {
    const issued = createRefreshToken();

    expect(issued.sessionId).toMatch(UUID);
    expect(issued.tokenHash).toMatch(/^[0-9a-f]{64}$/);
    expect(issued.tokenHash).not.toContain(issued.sessionId);

    const parsed = parseRefreshToken(issued.token);
    expect(parsed?.sessionId).toBe(issued.sessionId);
    expect(parsed?.secret).toBeDefined();
    expect(hashRefreshSecret(parsed?.secret ?? '')).toBe(issued.tokenHash);
    expect(refreshTokenMatches(parsed?.secret ?? '', issued.tokenHash)).toBe(
      true,
    );
  });

  it('rotates secrets for the same session and produces a different hash', () => {
    const first = createRefreshToken();
    const rotated = rotateRefreshToken(first.sessionId);

    expect(rotated.sessionId).toBe(first.sessionId);
    expect(rotated.token).not.toBe(first.token);
    expect(rotated.tokenHash).not.toBe(first.tokenHash);
    expect(
      refreshTokenMatches(parseSecret(first.token), rotated.tokenHash),
    ).toBe(false);
  });

  it('rejects a non-matching secret', () => {
    const issued = createRefreshToken();
    expect(refreshTokenMatches('not-the-secret', issued.tokenHash)).toBe(false);
  });

  it.each(['', 'no-separator', 'not-a-uuid.secret', '.secret', 'session.'])(
    'rejects malformed refresh token %j',
    (token) => {
      expect(parseRefreshToken(token)).toBeNull();
    },
  );

  it('rejects secrets shorter than 32 characters', () => {
    const sessionId = createRefreshToken().sessionId;
    expect(parseRefreshToken(`${sessionId}.short`)).toBeNull();
  });
});

function parseSecret(token: string): string {
  return parseRefreshToken(token)?.secret ?? '';
}
