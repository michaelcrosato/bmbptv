// A small client for the online records service, built on fetch (no runtime libraries): PostgREST table reads and
// function calls, and GoTrue's Google sign-in with PKCE. Every request times out; every response is checked
// against the contract before it is used.
import type {Schema} from '../../core/core-api.ts';
import {RECORD_LIMITS} from '../records.data.ts';
import {AUTH_SESSION, CloudError, expectShape, type AuthSession} from './cloud-contract.ts';

export interface CloudEndpoint { url: string; key: string }

function timeoutSignal(ms: number): AbortSignal | undefined {
  return typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(ms)
    : undefined;
}

export class CloudClient {
  readonly url: string;
  readonly key: string;
  private readonly fetcher: typeof fetch;
  // The signed-in access token for a request, refreshed when close to expiry; null when signed out.
  token: () => Promise<string | null> = async () => null;

  constructor(endpoint: CloudEndpoint, fetcher: typeof fetch) {
    this.url = endpoint.url.replace(/\/+$/, '');
    this.key = endpoint.key;
    // Called as a plain function: the browser's fetch throws "Illegal invocation" when called as another's method.
    this.fetcher = (input, init) => fetcher(input, init);
  }

  private async request(path: string, init: {method: string; body?: unknown; bearer?: string | null}):
    Promise<unknown> {
    const bearer = init.bearer === undefined ? await this.token() : init.bearer;
    const headers: Record<string, string> = {apikey: this.key, Authorization: `Bearer ${bearer ?? this.key}`,
      Accept: 'application/json'};
    if (init.body !== undefined) headers['Content-Type'] = 'application/json';
    let response: Response;
    try {
      response = await this.fetcher(`${this.url}${path}`, {method: init.method, headers,
        body: init.body === undefined ? undefined : JSON.stringify(init.body),
        signal: timeoutSignal(RECORD_LIMITS.requestTimeoutMs)});
    } catch (error) {
      throw new CloudError(`network: ${error instanceof Error ? error.name : 'failed'}`);
    }
    const text = await response.text().catch(() => '');
    if (!response.ok) throw new CloudError(`${path.split('?')[0]}: HTTP ${response.status}`, response.status);
    if (!text) return null;
    try { return JSON.parse(text) as unknown; } catch { throw new CloudError(`${path}: not JSON`, response.status); }
  }

  // GET /rest/v1/<table>?<query>
  async select<T>(table: string, query: Record<string, string>, schema: Schema<T>): Promise<T> {
    const q = new URLSearchParams(query).toString();
    return expectShape(schema, await this.request(`/rest/v1/${table}?${q}`, {method: 'GET'}), table);
  }

  // POST /rest/v1/rpc/<name>
  async rpc<T>(name: string, body: object, schema: Schema<T> | null): Promise<T | null> {
    const value = await this.request(`/rest/v1/rpc/${name}`, {method: 'POST', body});
    return schema ? expectShape(schema, value, name) : null;
  }

  // Where to send the player for Google sign-in (PKCE: the code comes back as ?code= on the redirect).
  authorizeUrl(redirect: string, challenge: string): string {
    const q = new URLSearchParams({provider: 'google', redirect_to: redirect, scopes: 'openid email profile',
      code_challenge: challenge, code_challenge_method: 's256'});
    return `${this.url}/auth/v1/authorize?${q.toString()}`;
  }

  async exchangeCode(code: string, verifier: string): Promise<AuthSession> {
    const value = await this.request('/auth/v1/token?grant_type=pkce',
      {method: 'POST', body: {auth_code: code, code_verifier: verifier}, bearer: null});
    return expectShape(AUTH_SESSION, value, 'sign-in');
  }

  async refresh(refreshToken: string): Promise<AuthSession> {
    const value = await this.request('/auth/v1/token?grant_type=refresh_token',
      {method: 'POST', body: {refresh_token: refreshToken}, bearer: null});
    return expectShape(AUTH_SESSION, value, 'refresh');
  }

  // Signs out this device only (the account stays signed in elsewhere).
  async logout(access: string): Promise<void> {
    await this.request('/auth/v1/logout?scope=local', {method: 'POST', bearer: access});
  }
}
