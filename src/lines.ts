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
import {ROOM_DRIFT_LINES} from './rooms/drift/drift.lines.data.ts';
import {ROOM_GAUNTLET_LINES} from './rooms/gauntlet/gauntlet.lines.data.ts';
import {ROOM_GEOMETRY_LINES} from './rooms/geometry/geometry.lines.data.ts';
import {ROOM_HAUNTED_LINES} from './rooms/haunted/haunted.lines.data.ts';
import {ROOM_HOUSE_LINES} from './rooms/house/house.lines.data.ts';
import {ROOM_KIT_LINES} from './rooms/kit/kit.lines.data.ts';
import {ROOM_PAINT_LINES} from './rooms/paint/paint.lines.data.ts';
import {ROOM_POWDER_LINES} from './rooms/powder/powder.lines.data.ts';
import {ROOM_RINGFALL_LINES} from './rooms/ringfall/ringfall.lines.data.ts';
import {ROOM_ROBOTRON_LINES} from './rooms/robotron/robotron.lines.data.ts';
import {ROOM_TILT_LINES} from './rooms/tilt/tilt.lines.data.ts';
import {ROOM_TRAIN_LINES} from './rooms/train/train.lines.data.ts';
import {ROOMS_SHARED_LINES} from './rooms/rooms-shared.lines.data.ts';
import {BROADCAST_LINES} from './sim/broadcast/broadcast.lines.data.ts';
import {CIRCUIT_LINES} from './sim/circuit/circuit.lines.data.ts';
import {CONTESTANT_LINES} from './sim/contestant/contestant.lines.data.ts';
import {ENEMY_LINES} from './sim/enemies/enemies.lines.data.ts';
import {MOMENT_LINES} from './sim/moments/moments.lines.data.ts';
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
import {HUD_LINES} from './ui/hud/hud.lines.data.ts';
import {MENU_LINES} from './ui/kit/menu.lines.data.ts';
import {PAUSE_LINES} from './ui/screens/pause/pause.lines.data.ts';
import {APP_LINES} from './app/app.lines.data.ts';
import {EDITOR_LINES} from './editor/editor.lines.data.ts';
import {RENDER_LINES} from './render/render.lines.data.ts';
import {COOP_LINES} from './ui/screens/coop/coop.lines.data.ts';
import {GUIDE_LINES} from './ui/screens/guide/guide.lines.data.ts';
import {HELP_LINES} from './ui/screens/help/help.lines.data.ts';
import {HUB_LINES} from './ui/screens/hub/hub.lines.data.ts';
import {MAP_LINES} from './ui/screens/map/map.lines.data.ts';
import {PRIVACY_LINES} from './ui/screens/privacy/privacy.lines.data.ts';
import {RESULTS_LINES} from './ui/screens/results/results.lines.data.ts';
import {ROSTER_LINES} from './ui/screens/roster/roster.lines.data.ts';
import {TITLE_LINES} from './ui/screens/title/title.lines.data.ts';

export const LINE_TABLES: readonly LineTable[] = [
  CONTROL_LINES,
  PRIZE_LINES,
  RECORDS_LINES,
  SESSION_LINES,
  SETTINGS_LINES,
  ROOM_LINES,
  ROOM_DRIFT_LINES,
  ROOM_GAUNTLET_LINES,
  ROOM_GEOMETRY_LINES,
  ROOM_HAUNTED_LINES,
  ROOM_HOUSE_LINES,
  ROOM_KIT_LINES,
  ROOM_PAINT_LINES,
  ROOM_POWDER_LINES,
  ROOM_RINGFALL_LINES,
  ROOM_ROBOTRON_LINES,
  ROOM_TILT_LINES,
  ROOM_TRAIN_LINES,
  ROOMS_SHARED_LINES,
  BROADCAST_LINES,
  CIRCUIT_LINES,
  CONTESTANT_LINES,
  ENEMY_LINES,
  MOMENT_LINES,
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
  HUD_LINES,
  MENU_LINES,
  PAUSE_LINES,
  APP_LINES,
  EDITOR_LINES,
  RENDER_LINES,
  COOP_LINES,
  GUIDE_LINES,
  HELP_LINES,
  HUB_LINES,
  MAP_LINES,
  PRIVACY_LINES,
  RESULTS_LINES,
  ROSTER_LINES,
  TITLE_LINES,
];

export const LINE_BLOCK: LineBlock = lineBlock(LINE_TABLES, TRANSLATOR.names, TRANSLATOR.brief);
