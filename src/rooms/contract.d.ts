// The room plugin contract: every hook a themed room may provide (all optional). The shared game calls them through
// activeRoom() (the room being played) or enemyHome(type) (the room an enemy kind belongs to). TypeScript checks each
// plugin object against this (npm run typecheck), so a misspelled hook or a wrong argument list is an error. Player, Enemy and Point: src/types.d.ts.

type Marker = { x: number; y: number; label: string; priority: number; color?: string };
type RayResult = { nearest: number; target: any };

interface RoomPlugin {
  id: string;

  // --- Room flow (host) ---
  /** The room's own fixed step (updateCircuit). */
  step?(dt: number): void;
  /** Holds the whole game step while true is returned (the Gauntlet hero choice). */
  holdStep?(dt: number): boolean;
  /** Upkeep every frame in play, outside the fixed step (updateArcade). */
  arcadeTick?(dt: number): void;
  /** The room runs its own combat instead of the shared encounter waves. */
  ownCombat?: boolean;
  /** Whether the room's challenge clock is running (false while a stage is getting ready). */
  roomClockRuns?(): boolean;
  /** Leaving this room for room `id`. */
  leave?(id: string): void;
  /** Any room is being entered (called on every plugin, before the new floor is made). */
  circuitEnter?(id: string, cfg: any): void;
  /** The room has its own weapons: a player's normal gun is put away at the door and given back when they leave. */
  ownWeapons?: boolean;
  /** The room ids this plugin plays (default: its own id); roomById() uses it. */
  ownsRoom?(id: string): boolean;
  /** Start-up: page elements and listeners (called on every plugin in list order, from menuButtonsSetup). */
  setup?(): void;
  /** Start-up, after the shared HUD buttons exist. */
  lateSetup?(): void;
  /** Start-up (a boot step): size and pre-draw the room's offscreen canvases. */
  prepareCanvases?(): void;
  /** Ids of the room's overlays (guides, pickers), so setOverlay() can show and hide them. */
  overlays?(): string[];
  /** Start this room as a practice run from its guide (id: the room id). */
  practice?(id: string): void;
  /** Any floor is being made (called on every plugin, before the layout): page classes, room visuals on or off. */
  floorChange?(which: string): void;
  /** Prepares this room's own floor instead of the shared tiles (a no-op for rooms drawn every frame). */
  paintFloor?(): void;
  /** The first enemy of a wave when the room has no spawn plan (default: a grunt). */
  defaultEnemy?(index: number): string;
  /** The room an enemy kind may spawn in when the dev panel forces it (undefined: any room). */
  spawnRoom?(type: string): string | undefined;
  /** An experiment room's live numbers for its secret's progress line, or null when it is not running. */
  secretLive?(id: string): Record<string, any> | null;
  /** A new run starts (called on every plugin): clear the room's caches. */
  newRun?(): void;
  /** Coming back to this room after clearing it. */
  reenter?(): void;
  /** Starting this room fresh (instead of the first wave). */
  start?(): void;
  /** The room's opening countdown ended: start at once (skip the room's own get-ready timer). */
  introDone?(): void;
  /** The room's hints, in order (they flash one at a time over its first 30 seconds); touch: touch controls. */
  hints?(id: string, touchControls: boolean): readonly string[];

  // --- The player ---
  speedScale?(pl: Player): number;
  playerMotion?(v: any, speed: number, dt: number, pl: Player): { dx: number; dy: number } | undefined;
  /** Moves the player (walls, cover...); true if the room moved them. */
  movePlayer?(pl: Player, dx: number, dy: number, dt?: number, worldEffects?: boolean): boolean;
  afterPlayerMove?(pl: Player): void;
  playerTick?(dt: number, v: any, pl: Player): void;
  /** Replaces all firing (the Paint room's ink guns); true if it did. */
  fireAll?(a: number, demo: boolean, pl: Player): boolean;
  /** Fires the room's own gun or blocks firing; true if the room handled it. */
  fire?(a: number, demo: boolean, pl: Player): boolean;
  weaponFired?(type: string, a: number, pl: Player): void;
  /** Only one gun fires at a time (no Triple Threat). */
  singleGun?: boolean;
  storedGunReady?(pl: Player): boolean;
  throwSwap?(pl: Player): any;
  onWipe?(pl: Player): void;
  wipeDamage?(e: Enemy): number | undefined;
  /** Whether a hit taken now counts against the room's secret challenge. */
  countsHit?(): boolean;
  playerDeath?(pl: Player): void;
  keepOnRespawn?(e: Enemy): boolean;
  /** A player back after a continue (full room reset: health, loadout, safe spot). */
  respawnPlayer?(q: Player): void;
  respawnSpots?: Point[];
  safeSpot?(x: number, y: number, r: number): Point;
  /** A player back after losing a life. */
  rescuePlayer?(pl: Player): void;
  action?(hold: boolean): any;
  holdAction?: boolean;
  /** Controller Y (room action); `pressed` is false when this room is not being played. */
  padAction?(pressed: boolean): void;
  /** Y was pressed during the opening countdown: set the room's "held" flag without acting. */
  padSync?(held: boolean): void;
  /** Every controller poll, before the shared controls: true takes the controller this frame (the hero choice). */
  pollPad?(): boolean | void;
  /** The shoulder buttons do something else here, so they are not the wipe. */
  padShouldersBusy?: boolean;
  skipTarget?(target: any, pl: Player): boolean;

  // --- Weapons, rays, flames, pickups ---
  rayTargets?(origin: Point, dx: number, dy: number, nearest: number, target: any): RayResult;
  rayHit?(target: any, dx?: number, dy?: number, pl?: Player): boolean;
  rayImpact?(origin: Point, end: Point, damage: number, pl: Player): void;
  rayWall?(x: number, y: number, dx: number, dy: number, d: number): number | undefined;
  flameHits?(muzzle: Point, a: number, reach: number, halfAngle: number, pl?: Player): void;
  visible?(from: Point, to: Point): boolean;
  splash?(x: number, y: number, r: number, dmg: number, owner: number): boolean;
  splashHits?(x: number, y: number, r: number, owner?: number): void;
  updateBullets?(dt: number): boolean;
  bulletStep?(b: any): void;
  /** A player shot after it moved and before it hits enemies: true if the room stopped it (walls, bumpers, a tail). */
  bulletContact?(b: any): boolean;
  /** A player shot hit enemy e (after the damage). */
  bulletHit?(b: any, e: Enemy): void;
  enemyBulletStep?(b: any, dt?: number): boolean | void;
  spawnPickup?(type: string, x: number, y: number, ttl: number): any;
  /** A player touches a pickup, before the usual checks (already taken, paused, dead): true if the room took it. */
  claimPickup?(item: any, pl: Player): boolean;
  /** A player collects a pickup (after the usual checks): true if the room handled it. */
  collect?(item: any, pl: Player): boolean;
  /** A player is hurt: true if the room's own health took the hit. */
  absorbHit?(amount: number, pl: Player): boolean;
  /** A pickup kind of this room (collected with pickupBurst instead of score text and sparks). */
  ownsPickup?(type: string): boolean;
  pickupBurst?(item: any, col: string): void;
  /** An ammo gift was granted to player q (called on every plugin). */
  ammoGift?(q: Player, ammo: number, delta: number): void;
  weaponName?(type: string): string | undefined;
  weaponLabelText?(pl: Player): string | undefined;
  defaultGunName?(pl: Player): string;
  defaultGunPopup?(pl: Player): string | undefined;
  defaultGunColor?(pl: Player): string;

  // --- Enemies (the room being played) ---
  updateEnemy?(e: Enemy, dt: number, pl: Player): boolean;
  moveEnemy?(e: Enemy, dx: number, dy: number, pl: Player): boolean;
  takeDamage?(e: Enemy, dmg: number, kind: string, owner: number, noDrop: boolean, pl: Player): boolean;
  damageFilter?(e: Enemy, dmg: number, kind: string, owner: number, pl?: Player): boolean;
  adjustDamage?(e: Enemy, dmg: number, kind: string): number;
  enemyDeath?(e: Enemy, noDrop: boolean, kind?: string, owner?: number, pl?: Player): boolean;

  // --- Enemy kinds (whatever room they are in; found with enemyHome(type)) ---
  ownsEnemy?(type: string): boolean;
  placeEnemy?(e: Enemy): void;
  initEnemy?(e: Enemy, door?: number, pl?: Player): void;
  takeEnemyDamage?(e: Enemy, dmg: number, noDrop: boolean, kind: string, owner: number, pl: Player): boolean;
  shieldBlocks?(e: Enemy, dmg: number, kind: string, owner: number, pl: Player): boolean;
  onEnemyHit?(e: Enemy, owner: number, pl: Player): void;
  enemyKilled?(e: Enemy, noDrop: boolean, kind: string, owner: number, pl: Player): boolean;
  updateOwnEnemy?(e: Enemy, dt: number, demo: boolean, pl: Player): boolean;
  bossHint?(q: Enemy): string;

  // --- Drawing and HUD ---
  drawWorld?(): void;
  drawSurround?(): void;
  /** Colour of the screen around the arena. */
  surround?: string;
  /** The room draws its own floor (no shared floor paint). */
  ownFloor?: boolean;
  extendedFloor?: { palette: [string, string]; grid?: false; gridAlpha?: number; gridCell?: number };
  fx?(dt: number): void;
  /** Visual upkeep every effects step, whichever room is played (called on every plugin, before fx). */
  visualStep?(dt: number): void;
  hud?(): void;
  /** Every HUD refresh, whichever room is played (called on every plugin). */
  hudRefresh?(): void;
  /** The page layout was reset (drop cached canvases sized for it). */
  layoutReset?(): void;
  ownsWeaponHUD?(): boolean;
  ownsWeaponLine?(): boolean;
  weaponLabel?(el: any): boolean;
  weaponTap?(): void;
  weaponHold?(): void;
  actionButton?(): { label: string; aria: string };
  actionCount?(): number | undefined;
  urgentObjective?(): string | undefined;
  objective?(): string | undefined;
  boss?(): { q: Enemy; name: string } | null;
  idleBossHint?(): string;
  bossPhasePause?(): boolean;
  healthBar?(q: Player): { hp: number; max: number; shield?: number; shieldMax?: number };
  markers?(targets: Marker[]): void;
  giftRow?: number;
  giftSpot?(gift: any): any;
  loadoutText?(pl: Player): string | undefined;
  rollColor?(): string | undefined;

  // --- Co-op ---
  /** On the host: a co-op guest pressed a room action (coopAction); true if it was this room's. */
  guestAction?(action: any, q: Player): boolean;
  /** A guest replays one of the host's room events; true if it was this room's. */
  netEvent?(e: any): boolean;
  /** After each host snapshot, on a guest; `active` is whether this room is being played. */
  afterSnapshot?(active: boolean): void;
  /** A guest re-simulates its own movement (prediction): drop per-step caches. */
  beginPrediction?(): void;
  /** On a guest: false rejects a host snapshot this room cannot use. */
  snapshotValid?(msg: any): boolean;
  /** A message type guests send to the host for this room, and how the host handles it (q: the sender). */
  guestMessage?: string;
  onGuestMessage?(msg: any, q: Player | undefined): void;

  // --- Dev panel ---
  devAction?(action: string, enemy?: string): boolean;
  devKeepOnClear?(e: Enemy): boolean;
  devNoBoarding?: string;
  devNeedsRoom?: string;
  devSpawnBlocked?(type: string): boolean;
  devWeapons?(power: number): any[] | null;
  devWeaponStats?(s: any, id: string, power: number, rate: number): boolean;
  devPlayerRows?(num: (v: number, d?: number) => string): [string, any][];
  devAbilityRows?(sec: (v: number) => string): [string, any][];
  devLoadout?(): void;
  /** Adds the room's groups and fields to the dev panel (called on every plugin, in list order). */
  devSchema?(): void;
  /** A dev panel button of this room was pressed; true if it was one. */
  devButton?(action: string): boolean;
  /** The dev panel's Clear effects button. */
  devClearEffects?(): void;
  /** A dev value changed live. */
  devApplyLive?(key: string): void;
  /** A dev test just started. */
  devStarted?(): void;
  /** Particles the room keeps (for the dev readout). */
  particleCount?(): number;
  /** The room's part of the dev snapshot download. */
  devState?(): Record<string, any>;
  /** The room's rows in the dev readout. */
  devReadoutRows?(): [string, any][];
}
