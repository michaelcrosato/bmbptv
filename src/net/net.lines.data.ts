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
  },
  notes: {
    'net.service': 'A message from the connection service, shown in its own words.',
  },
} as const;
