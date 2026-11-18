// Online co-op's team notices (AI Hub Languages v1): who joined, left or lost the connection, shown on every screen.
// {player} is the contestant's typed name.
export const NET_LINES = {
  lines: {
    'net.joined': '{player} joined the show.',
    'net.back': '{player} is back on the show.',
    'net.left': '{player} left the show.',
    'net.disconnected': '{player} disconnected.',
    'net.lost': '{player} lost the connection.',
    'net.service': '{text}',
    'net.wait.left_title': 'Host left the show',
    'net.wait.left': 'The session has ended. Leave this game to host or join a new show.',
    'net.wait.lost_title': 'Connection lost',
    'net.wait.lost': 'Trying to reconnect. Keep this page open, or leave to return to solo play.',
    'net.wait.retry': '{reason} Retrying automatically, or leave to return to solo play.',
    'net.wait.stale_title': 'Waiting for the host',
    'net.wait.stale': 'No recent game update. Controls will return when the connection recovers.',
    'net.wait.paused_title': 'Host paused',
    'net.wait.paused': 'The host opened a menu or map. Your team is safe until the host returns.',
    'net.reason.version': 'Different game version. All players need the same version of the game. Reload the page to update.',
    'net.reason.token': 'Invalid session. Leave and rejoin the room.',
    'net.reason.started': 'The show has started. New players can join the next lobby.',
    'net.reason.full': 'The room is full. Four players maximum.',
    'net.reason.moved': 'This seat is now played in another tab or window.',
    'net.reason.other': 'The host could not take this player.',
  },
  notes: {
    'net.service': 'A message from the connection service, shown in its own words.',
    'net.wait.lost_title': 'The title of the screen a co-op guest sees while the game is not reaching them. In capitals.',
    'net.wait.retry': '{reason} is one of the net.reason lines: why the host turned this player away.',
  },
} as const;
