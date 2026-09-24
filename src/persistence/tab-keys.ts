// The two per-tab keys (sessionStorage): they survive a reload or a sign-in redirect in the same tab, never more.
import type {CoopSession, SaveKey, SignInNote} from './persistence-types.ts';

// Co-op: the seat token for each room code this tab joined, so a reload can take the same seat back.
export const COOP_CODE = /^[A-Z0-9]{4,12}$/;
export const COOP_TOKEN = /^[A-Za-z0-9]{8,64}$/;

export function coopSessionFrom(raw: unknown): CoopSession | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const tokens = (raw as {tokens?: unknown}).tokens;
  if (!tokens || typeof tokens !== 'object' || Array.isArray(tokens)) return undefined;
  const out: Record<string, string> = {};
  for (const [code, token] of Object.entries(tokens).slice(-8)) {
    if (COOP_CODE.test(code) && typeof token === 'string' && COOP_TOKEN.test(token)) out[code] = token;
  }
  return {tokens: out};
}

export const coopSessionKey: SaveKey<CoopSession> = {
  name: 'bmbp2-coop-session', version: 1, maxBytes: 2000, session: true, defaults: () => ({tokens: {}}),
  read: raw => coopSessionFrom(raw),
};

// Sign-in: the note left before leaving for Google. It carries the one-time PKCE verifier for the code exchange and
// whether to reopen Player records on return. It is removed as soon as the return is handled, signed in or not.
export const PKCE_VERIFIER = /^[A-Za-z0-9._~-]{43,128}$/;

export function signInNoteFrom(raw: unknown): SignInNote | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const {verifier, openRecords} = raw as {verifier?: unknown; openRecords?: unknown};
  if (typeof verifier !== 'string' || !PKCE_VERIFIER.test(verifier)) return undefined;
  return {verifier, openRecords: openRecords === true};
}

export const signInNoteKey: SaveKey<SignInNote | null> = {
  name: 'bmbp2-signin', version: 1, maxBytes: 400, session: true, defaults: () => null,
  read: raw => (raw === null ? null : signInNoteFrom(raw)),
};
