// The lobby's words: statuses and the reasons a guest cannot join.
export const LOBBY_TEXT = {
  opening: 'Connecting to the room service…',
  share: 'Share this code with up to three friends.',
  finding: 'Finding the host…',
  waitingAccept: 'Connected. Waiting for the host to accept the player.',
  back: 'The show is back in the lobby. Ready up for a new run.',
  lost: 'Connection lost. Check the room code and relay settings.',
  retrying: 'Connection lost. Retrying automatically…',
  badCode: 'Enter the eight-character room code from the host.',
  version: 'Different game version. All players need the same version of the game. Reload the page to update.',
  token: 'Invalid session. Leave and rejoin the room.',
  started: 'The show has started. New players can join the next lobby.',
  full: 'The room is full. Four players maximum.',
  hostLeft: 'The host closed the show.',
  moved: 'This seat is now played in another tab or window.',
} as const;

// Why a host turns a player away: sent by name, so the guest shows it in its own language (net.reason.* lines). The
// English above stays the lobby's status for tests and tools.
export type RejectReason = 'version' | 'token' | 'started' | 'full' | 'moved';

export const seatedText = (pid: number): string =>
  `You are P${pid + 1}. Set up your contestant, then select Ready.`;
