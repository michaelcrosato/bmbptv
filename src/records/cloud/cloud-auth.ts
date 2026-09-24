// Google sign-in for the online records (PKCE), and the saved session. Before leaving for Google the page saves a
// per-tab note with the one-time verifier; on return the ?code= is exchanged for a session. The note is removed as
// soon as the return is handled, signed in or not, so a cancelled sign-in never reopens records later (legacy
// oddity 8), and the address is tidied before any syncing starts.
import {
  cloudSessionKey, PKCE_VERIFIER, signInNoteKey, type CloudSession, type Store,
} from '../../persistence/persistence-api.ts';
import {RECORD_LIMITS} from '../records.data.ts';
import type {CloudClient} from './cloud-client.ts';
import type {AuthSession} from './cloud-contract.ts';

export interface SignInReturn {
  session: CloudSession | null; // a new session from the code exchange
  returned: boolean;            // the address carried a sign-in result (?code= or ?error=)
  failed: boolean;              // it carried an error, or the exchange failed
  openRecords: boolean;         // the note asked to reopen Player records
  cleanUrl: string | null;      // the address without the sign-in parameters
}

const VERIFIER_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~';

export function pkceVerifier(random: (bytes: Uint8Array<ArrayBuffer>) => Uint8Array): string {
  const bytes = random(new Uint8Array(64));
  return Array.from(bytes, b => VERIFIER_CHARS[b % VERIFIER_CHARS.length]).join('');
}

export async function pkceChallenge(verifier: string, subtle: SubtleCrypto): Promise<string> {
  const digest = new Uint8Array(await subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
  let text = '';
  for (const b of digest) text += String.fromCharCode(b);
  return btoa(text).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function sessionFrom(s: AuthSession, nowS: number): CloudSession {
  return {access: s.access_token, refresh: s.refresh_token, expiresAt: s.expires_at ?? nowS + s.expires_in,
    user: s.user.id};
}

export class CloudAuth {
  session: CloudSession | null;
  private readonly store: Store;
  private readonly client: CloudClient;
  private readonly nowS: () => number;
  private refreshing: Promise<string | null> | null = null;

  constructor(store: Store, client: CloudClient, nowMs: () => number) {
    this.store = store;
    this.client = client;
    this.nowS = () => Math.floor(nowMs() / 1000);
    this.session = store.load(cloudSessionKey);
    client.token = () => this.token();
  }

  // Saves the note and returns the Google sign-in address.
  async begin(redirect: string, openRecords: boolean, crypto: Crypto): Promise<string> {
    const verifier = pkceVerifier(b => crypto.getRandomValues(b));
    if (!PKCE_VERIFIER.test(verifier) || !this.store.save(signInNoteKey, {verifier, openRecords})) {
      throw new Error('The sign-in note could not be saved.');
    }
    return this.client.authorizeUrl(redirect, await pkceChallenge(verifier, crypto.subtle));
  }

  // Handles a return from Google in the current address, if any. Only a tab that left a note is expecting one, so a
  // ?code= in any other address is left alone. The note is used once: any start of the page removes it.
  async finish(href: string): Promise<SignInReturn> {
    const url = new URL(href), code = url.searchParams.get('code');
    const error = url.searchParams.get('error') ?? url.searchParams.get('error_description');
    const note = this.store.load(signInNoteKey);
    if (note) this.store.remove(signInNoteKey);
    const out: SignInReturn = {session: null, returned: !!note && (!!code || !!error), failed: false,
      openRecords: false, cleanUrl: null};
    if (!out.returned || !note) return out;
    for (const name of ['code', 'error', 'error_code', 'error_description']) url.searchParams.delete(name);
    out.cleanUrl = url.pathname + url.search + url.hash;
    out.openRecords = note.openRecords;
    if (!code) { out.failed = true; return out; }
    try { this.set(sessionFrom(await this.client.exchangeCode(code, note.verifier), this.nowS())); } catch {
      out.failed = true;
      return out;
    }
    out.session = this.session;
    return out;
  }

  private set(session: CloudSession | null): void {
    this.session = session;
    if (session) this.store.save(cloudSessionKey, session);
    else this.store.remove(cloudSessionKey);
  }

  // The saved session again: another tab signed in or out, or refreshed the tokens.
  reload(): CloudSession | null {
    this.session = this.store.load(cloudSessionKey);
    return this.session;
  }

  // The access token for a request, refreshed shortly before it expires. A refused refresh signs out, unless another
  // tab refreshed first (its new tokens are saved, and this tab's old refresh token was spent).
  async token(): Promise<string | null> {
    const s = this.session;
    if (!s) return null;
    if (s.expiresAt - this.nowS() > RECORD_LIMITS.refreshEarlyS) return s.access;
    this.refreshing ??= this.client.refresh(s.refresh).then(next => {
      this.set(sessionFrom(next, this.nowS()));
      return next.access_token;
    }, (error: {status?: number}) => {
      const saved = this.reload();
      if (saved && saved.user === s.user && saved.refresh !== s.refresh) return saved.access;
      if (error.status === 400 || error.status === 401) this.set(null);
      else this.session = s;
      return null;
    }).finally(() => { this.refreshing = null; });
    return this.refreshing;
  }

  // Signs this device out. The saved session is removed even if the service cannot be reached.
  async signOut(): Promise<boolean> {
    const s = this.session;
    let ok = true;
    if (s) { try { await this.client.logout(s.access); } catch { ok = false; } }
    this.set(null);
    return ok;
  }
}
