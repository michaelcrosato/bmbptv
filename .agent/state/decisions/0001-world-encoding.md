# 0001 World encoding: canonical plain data, hashed bit for bit

**Decision.** The World is plain JSON-compatible data (numbers, strings, booleans, arrays, plain objects; no Maps,
Sets, classes or functions). Fingerprints hash every number's 64 bits (`core/hash.ts`, -0 counts as 0). Snapshots,
saves and sessions use JSON, which round-trips every finite double exactly.

**Instead of** a custom fixed-order binary encoding (design 2.3). JSON gives the same exactness for doubles with no
schema to keep in step with the World, and the network cost is fine at 20 snapshots a second.

**Check.** `sim/world/world.test.ts`: a World survives a JSON round trip and plays on with the same fingerprint.
Lint forbids `new Map`/`new Set` in simulation code.
