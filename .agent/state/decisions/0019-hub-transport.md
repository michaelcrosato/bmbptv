# 0019 Online co-op goes over 52in1's session channel, one broadcast a snapshot

**Decision.** From 2026-11-18 (plan 4.7) a 52in1 round in a shared world carries the existing co-op engine over the
hub's session channel: `src/net/transport/hub-transport.ts` implements the net transport contract on `AIHub.send`
and its `message` and `leave` events, and `NetSession.hostRound` / `joinRound` seat the round the hub dealt (player i
is seat i, a standard new contestant under the hub's name; the host's own seat is `AIHub.me`, or none on a server).
The hub allows 16 KB a message and 20 messages a second from each copy (bursts to 40), and drops the rest, so:

- **One outbox a copy, packed** (`hub-stream.ts`): everything a copy sends waits in one queue and leaves in hub
  messages `{n, m}` of at most 16,000 bytes of JSON (counted in UTF-8, which is never less than the hub's own count),
  at most 16 a second with a burst of 3 (never 20 in any second). A message too big for one is cut into parts that
  follow each other; a receiver notices a missed hub message by `n` and loses only the message cut across it.
- **The host broadcasts.** The transport has a `fanout` link to every guest at once, reliable and in order. With one,
  `NetHost` sends each snapshot once (every 4 steps, 15 a second, every 200 ms while it takes no steps), as a patch
  against the snapshot it sent before, with the events since: no guest's acknowledgement is needed, since each one
  holds that snapshot. The whole World goes to everyone when a guest has none yet (seated, or still asking for one
  3 s after the last). Its other messages (welcome, pong) ride along with the next snapshot, waiting at most 100 ms.
- **Graceful when big or busy.** While a message's worth of bytes still waits, the transport refuses the next
  snapshot patch (`'fast'`); the host skips it, its events wait (the backlog keeps its cap and sheds the oldest
  effects first), and the next patch is against the last one that went: fewer, fuller snapshots. A whole World is
  never refused; at about 20 to 50 KB it travels as two to four hub messages.
- **Guests batch.** A guest's newest input message replaces the one waiting (each carries every frame the host has
  not applied), so a guest stepping 60 times a second sends 16 messages a second, about four frames each. Inputs go
  reliably: unreliable, a lost batch left the guest's player standing still on the host about once a second. The host
  waits for more frames before catching up (`hubCatchUpAfter` 10 instead of 6).
- **The hub decides who is in.** A guest's seat is the link the hub says it speaks on; a `leave` closes it (its player
  leaves play); a quiet guest only leaves play until its messages return; no lobby, join or leave notices (52in1 shows
  who leaves). The host starts the show when every guest has said hello or when play begins.

Measured (`npm run net-lab -- --ping 150 --jitter 50 --loss 5 --hub 1`, three seeds): the guest's player moves on the
host with no stills, its input arriving 186 to 194 ms after the press; everyone else is drawn 229 to 236 ms behind the
host on the guest's screen; 86 to 90 KB/s to the guest, 9 to 10 KB/s from it (the loopback's per-guest patches at
30 a second: 173 and 31 KB/s, 175 ms behind). `npm run hub:check`: every mode at 1 to 4 players on the poor network,
host leaving, time-up and the server pass.

**Instead of** per-guest patches against each guest's acknowledged snapshot, as over WebRTC: with four players that
is three messages a step, over the hub's rate, and three times the bytes. Sending snapshots unreliably would lose a
large one whole (the hub's unreliable messages over about 1,200 bytes are lost if any packet is).

**Check.** `src/net/transport/hub-stream.test.ts` (bytes counted exactly, cutting, packing, a missed message),
`src/net/transport/hub-transport.test.ts` (links, the fanout, holding, refusing, the welcome's limits),
`src/net/hub-round.test.ts` (four players on a poor network within the limits, batched inputs, a whole World in parts,
a busy channel, a server, leaving and arriving late), `src/app/links/session-link.test.ts`, `npm run hub:check`.
