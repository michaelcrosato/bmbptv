// The online records service's contract (a Supabase project: PostgREST tables and functions, GoTrue sign-in), as
// the legacy client used it (legacy game.js 4404-4518). Every response is checked here before it is used; anything
// else is a CloudError. The server side is supabase/migrations: these shapes are what the game sends and reads.
import {arr, bool, num, obj, opt, parse, plain, str, type Schema} from '../../core/core-api.ts';

export const UUID_TEXT = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const uuid = () => str({max: 36, pattern: UUID_TEXT});
const progressJson = plain({maxDepth: 3, maxItems: 64, maxString: 64});

// cloud-config.json, served next to the game. Absent (404) or enabled: false means offline-only records.
export const CLOUD_CONFIG = obj({enabled: bool(), url: opt(str({max: 300, pattern: /^https?:\/\/[^\s]+$/})),
  key: opt(str({max: 2000}))});

// table bmbp_devices: select=device_id,progress, player_id=eq.<account>, order=device_id, 500 rows per page.
export const DEVICE_ROWS = arr(obj({device_id: str({max: 64}), progress: progressJson}), {max: 500});
// table bmbp_players: select=arcade_name,listed, id=eq.<account>; zero or one row.
export const PLAYER_ROWS = arr(obj({arcade_name: str({max: 64}), listed: bool()}), {max: 1});

// rpc bmbp_save_progress {expected_player, device, progress} -> the stored progress after the server's merge.
export interface SaveProgressRequest { expected_player: string; device: string; progress: unknown }
export const SAVED_PROGRESS = progressJson;
// rpc bmbp_save_team_run {expected_player, run, score, players (2..4), won} -> nothing the game reads.
export interface SaveTeamRunRequest {
  expected_player: string; run: string; score: number; players: number; won: boolean;
}
// rpc bmbp_set_profile {expected_player, arcade_name (2-20 of [A-Za-z0-9 _.-]), listed} -> the profile.
export interface SetProfileRequest { expected_player: string; arcade_name: string; listed: boolean }
export const PROFILE = obj({arcade_name: str({max: 64}), listed: bool()});
// rpc bmbp_leaderboard {board: 'solo' | 'coop'} -> the top 50; a team row names its listed members.
export interface LeaderboardRequest { board: 'solo' | 'coop' }
export const BOARD_ROWS = arr(obj({rank: num({min: 0, max: 1e9}), arcade_name: str({max: 400}),
  score: num({min: 0, max: 9e15}), is_you: bool()}), {max: 100});

// GoTrue: POST /auth/v1/token?grant_type=pkce {auth_code, code_verifier}, and grant_type=refresh_token.
export const AUTH_SESSION = obj({access_token: str({max: 8000}), refresh_token: str({max: 1000}),
  expires_in: num({min: 0, max: 1e7}), expires_at: opt(num({min: 0, max: 1e11})), user: obj({id: uuid()})});

export const ARCADE_NAME = /^[A-Za-z0-9 _.-]{2,20}$/;

export type CloudConfig = {enabled: boolean; url?: string; key?: string};
export type DeviceRow = {device_id: string; progress: unknown};
export type ProfileRow = {arcade_name: string; listed: boolean};
export type BoardRowData = {rank: number; arcade_name: string; score: number; is_you: boolean};
export type AuthSession = {access_token: string; refresh_token: string; expires_in: number; expires_at?: number;
  user: {id: string}};

export class CloudError extends Error {
  readonly status: number;
  constructor(message: string, status = 0) {
    super(message);
    this.name = 'CloudError';
    this.status = status;
  }
}

// Checks a response against its shape; a mismatch is an error like any failed request.
export function expectShape<T>(schema: Schema<T>, value: unknown, what: string): T {
  const got = parse(schema, value);
  if (!got.ok) throw new CloudError(`${what}: unexpected response (${got.errors[0] ?? 'invalid'})`);
  return got.value;
}
