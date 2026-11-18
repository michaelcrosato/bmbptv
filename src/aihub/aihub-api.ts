// The aihub contract: 52in1's session client and settings, typed. Outside 52in1 both are absent (or the client is
// inactive) and the game plays as it always has. app/links/session-link.ts runs a round; the audio and the
// controller read the player's settings.
import type {AIHubClient, HubSettings} from './aihub-types.ts';

export type * from './aihub-types.ts';

// The session client, when the page carries it (the build pastes it in; tests may leave it out).
export function sessionClient(win: Window): AIHubClient | null {
  const client = (win as unknown as {AIHub?: AIHubClient}).AIHub;
  return client && typeof client.connect === 'function' ? client : null;
}

// Whether 52in1 opened this page for a session (true from the client's first line).
export const inSession = (win: Window): boolean => sessionClient(win)?.active === true;

// The player's 52in1 settings (music and effects volumes, vibration, the DualSense), or null on the game's own page.
export function hubSettings(win: Window): HubSettings | null {
  const s = (win as unknown as {AIHubSettings?: HubSettings}).AIHubSettings;
  return s && typeof s === 'object' ? s : null;
}
