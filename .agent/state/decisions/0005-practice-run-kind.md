# 0005 Practice is its own run kind

**Decision.** Practising a themed room starts a `practice` run config (solo, 5 lives, blaster or the room's chosen
loadout, damage numbers shown, no records). It no longer runs as a Dev Mode test that overwrote the player's saved
Dev values, as the legacy game did.

**Check.** `sim/run/run-config.ts` (`practiceConfig`); the tour browser test starts every room in practice.
