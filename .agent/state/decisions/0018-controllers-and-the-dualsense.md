# 0018 Every controller plays; a DualSense's extras go through 52in1

**Decision.** From 2026-11-18 (plan Phase 5) the game reads every connected controller and the one used last plays
(`src/input/pads.ts`); a pad that takes over starts with no button counted as pressed. Its make, from the id the
browser gives it (Xbox checked first, since an Xbox pad is a "Wireless Controller" too), picks the names in
`{key:action}` tags: `control.<action>.pad_playstation` (✕ ○ △ □, L1/R2, Create, Options, the touchpad) or
`pad_xbox`, else the generic `pad` line; Settings > Controller can fix one make. The pixel font draws ✕ ○ △ □.

52in1 owns the PS button and the Create + Options pair (catalogue.md, *Every key is the game's*): the game never reads
button 16; Create opens the map when it is let go, and not at all if Options was pressed while it was held; Options
pauses on its press unless Create is held. A DualSense's touchpad press (button 17) opens the map too.

Feel lives in the app (`app/links/pad-link.ts`, data in `pad-feel.data.ts`), never in the simulation: it reads the
local player's state and the step's events. Rumble (`vibrationActuator.playEffect('dual-rumble')`, on any pad that
has it) gives short distinct pulses: a hit, going down, a new gun, an explosion near by distance, a Bingo, The House's
next phase, a win; the strongest of a frame plays once. The game's own Vibration switch and strength scale it; 52in1
scales by the player's own setting itself, so the game does not multiply by `AIHubSettings.vibration`.

The DualSense's extras come only through 52in1 (`window.AIHubSettings.dualsense`; the catalogue forbids WebHID), each
only while its flag and the player's switch allow it: the light bar shows health (green to amber, red pulsing on the
last HP, dark red when down), gold while protected and a siren in The House, and is handed back (`light(null)`) off
play; R2 feels like the gun in hand (a `weapon` break per gun, `vibrate` at the fast guns' rate, `resist` for the
flamethrower, a pedal at the wheel) and L2 clicks while the perk is ready, both let go whenever play stops (pause,
menus, the end of a round); a left or right swipe on the touchpad switches guns on foot, as E or Circle does. Only
changes are sent. No motion of our own: the hub's Motion aim already adds the controller's turns to the right stick.
The speaker and microphone are not used. `hub:dualsense` names light bar, adaptive triggers, haptics, touchpad.
On a shared screen (PLAY TOGETHER) the extras follow the player whose seat's controller is the DualSense (52in1 holds
one); with none in a seat, the local player.

**Why.** The plan's D5 and the owner's ask for the PS5 controller's enhanced features, switched in Settings; 52in1's
catalogue rules for the hub's buttons and volumes; feel kept out of the exact simulation so sessions and co-op stay
the same on every device.
