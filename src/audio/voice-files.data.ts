// Every voice recording, loaded and decoded when sound is first switched on, so a line can start the moment the
// simulation schedules it. Ids are paths under assets/audio/ without ".mp3"; they match the simulation's clip table
// (sim/broadcast/voice.data.ts), which a test there checks. The music is composed in code (music/): the old
// recording, assets/music/circuit-1.mp3, is no longer played and ships only until the plan's step 2.1 removes every
// audio file.

export const VOICE_FILES: readonly string[] = [
  'announcer/go', 'announcer/good-luck', 'announcer/youll-need-it', 'announcer/big-money', 'announcer/big-prizes',
  'announcer/i-love-it', 'announcer/i-buy-that-for-a-dollar', 'announcer/ten-seconds', 'announcer/bingo',
  'announcer/cheer-1', 'announcer/yeah', 'announcer/woo',
  'voices/phase2', 'voices/warranty', 'voices/expense', 'voices/premium', 'voices/helicopter', 'voices/jeep',
  'voices/tankline', 'voices/dead-air', 'voices/zombie-line', 'voices/graveyard', 'voices/board-ready',
  'voices/boarded', 'voices/vehicle-lost', 'voices/fan-gift', 'voices/sponsor-gift', 'voices/killer-deal',
  'voices/cleanup', 'voices/overtime', 'voices/reunion',
];
