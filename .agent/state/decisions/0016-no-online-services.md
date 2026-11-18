# 0016 No online services: records stay on the device, online play goes through 52in1

**Decision.** On 2026-11-18 the owner removed everything online from the game (plan `.agent/plans/2026-11-52in1.md`,
Phase 1), as it moves to 52in1. Gone: Google sign-in, the Supabase records database (`supabase/`, its migrations and
the test that tied saved keys to them), the leaderboard, the Account tab, the online parts of the records service
(`src/records/cloud/`), the account and sign-in keys, and the game's own online connection: PeerJS signaling at
0.peerjs.com, WebRTC with Google's and Cloudflare's STUN servers, the private relay, the two-tab BroadcastChannel link,
the co-op lobby and its seat tokens. Player records, contestants and Prize Money stay on this device as before. Records
saved under an online account are read as this device's player's, so nobody loses progress. The keys the game no longer
uses are removed on start, by name (`forgetRetiredKeys`), never by clearing storage, which other games may share in
52in1. Online co-op keeps its engine (protocol, host, guest, prediction, the loopback); `NetSession` now takes its
transport from the app, and 52in1's session channel becomes that transport (plan 4.7). Privacy and terms are a screen
inside the game (`src/ui/screens/privacy/`), rewritten to stay true; the owner approves the wording.

This supersedes the online parts of 0010 (Vercel publishing, the build writing `cloud-config.json`, the migrations
test) and of 0014 (the kept cloud code and database).

**Instead of** keeping the invite-code co-op beside 52in1's sessions: 52in1's catalogue says nothing of a game's own
goes online, and its checker fails any page with `new WebSocket(` or `new RTCPeerConnection(`; one file serves both
the wall and sharing, so the connection had to go from the file.

**Check.** `src/records/records-service.test.ts` (records saved signed in still count), `src/persistence/
save-keys.test.ts` (retired keys removed, nothing else), `src/net/session/net-session.test.ts` (the session hosts on
the transport it is given), `tests/boot.spec.ts` (privacy and terms open inside the game), `npm run hub:catalogue` (no
"opens a connection").
