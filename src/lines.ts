// Every line players read, area by area (AI Hub Languages v1): the build writes them into the page's `game-lines`
// block (tools/one-file.mjs), the app reads them back at boot, and the tests install them in English
// (tools/test-setup.ts). Add an area's table here when its words move into a `*.lines.data.ts` file. Git merges this
// file with its union strategy, so parallel additions don't conflict.
import {SESSION_LINES} from './app/links/session.lines.data.ts';
import {PRIZE_LINES} from './content/prizes.lines.data.ts';
import {ROOM_LINES} from './content/rooms.lines.data.ts';
import {TRANSLATOR} from './content/translator.lines.data.ts';
import {DEV_LINES} from './dev/dev.lines.data.ts';
import {CONTROL_LINES} from './input/controls.lines.data.ts';
import {lineBlock, type LineBlock, type LineTable} from './lang/lang-api.ts';
import {NET_LINES} from './net/net.lines.data.ts';
import {RECORDS_LINES} from './records/records.lines.data.ts';
import {SETTINGS_LINES} from './ui/screens/settings/settings.lines.data.ts';
import {ROOMS_PENDING_LINES} from './rooms/rooms-pending.lines.data.ts';
import {BROADCAST_LINES} from './sim/broadcast/broadcast.lines.data.ts';
import {CIRCUIT_LINES} from './sim/circuit/circuit.lines.data.ts';
import {CONTESTANT_LINES} from './sim/contestant/contestant.lines.data.ts';
import {ENEMY_LINES} from './sim/enemies/enemies.lines.data.ts';
import {PERK_LINES} from './sim/perks/perks.lines.data.ts';
import {PHASE_LINES} from './sim/phases/phases.lines.data.ts';
import {PICKUP_LINES} from './sim/pickups/pickups.lines.data.ts';
import {PLAYER_LINES} from './sim/players/players.lines.data.ts';
import {REWARD_LINES} from './sim/rewards/rewards.lines.data.ts';
import {RUN_LINES} from './sim/run/run.lines.data.ts';
import {VEHICLE_LINES} from './sim/vehicles/vehicles.lines.data.ts';
import {WEAPON_LINES} from './sim/weapons/weapons.lines.data.ts';
import {RULE_CARD_LINES} from './ui/hud/card/rule-card.lines.data.ts';
import {TOGETHER_LINES} from './ui/screens/together/together.lines.data.ts';

export const LINE_TABLES: readonly LineTable[] = [
  CONTROL_LINES,
  PRIZE_LINES,
  RECORDS_LINES,
  SESSION_LINES,
  SETTINGS_LINES,
  ROOM_LINES,
  ROOMS_PENDING_LINES,
  BROADCAST_LINES,
  CIRCUIT_LINES,
  CONTESTANT_LINES,
  ENEMY_LINES,
  PERK_LINES,
  PHASE_LINES,
  PICKUP_LINES,
  PLAYER_LINES,
  REWARD_LINES,
  RUN_LINES,
  VEHICLE_LINES,
  WEAPON_LINES,
  NET_LINES,
  RULE_CARD_LINES,
  DEV_LINES,
  TOGETHER_LINES,
];

export const LINE_BLOCK: LineBlock = lineBlock(LINE_TABLES, TRANSLATOR.names, TRANSLATOR.brief);
