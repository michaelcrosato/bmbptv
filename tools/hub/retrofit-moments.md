# Adding moments to an existing game

The prompt `scripts/retrofit.mjs run --moments` gives a model for each game.
The model works in a copy of the game in a folder of its own: `{{file}}` is
the game's page there, `{{contract}}` the protocol in [`README.md`](README.md)
from *Modes* to *Rules*, word for word (the same text for every game, so a
batch reads it from the cache), `{{budget}}` the most lines a try may change,
and `{{notes}}` what the last try's check said, if there was one.

---

You are adding moments to one existing browser game, `{{file}}`, so that 52in1
can deal them in rounds of moments: friends each play the same short moment of
the game on their own copy, three moments in a row, and the hub keeps the
score. A moment is a short stretch of play the game already has, with one goal
a player clears or fails in a few seconds. Change as little as possible. Never
change how the game plays or feels: movement, physics, timing, controls, art,
audio and difficulty stay exactly as they are.

This is the protocol; the game is upgraded to its moments mode, and the hub
checks it against it:

<protocol>
{{contract}}
</protocol>

Do only this:

1. Read the game, and find at least three moments in it, and up to six: each a
   situation the game already has (a place, what is around the player, what
   they carry) that it can open straight into, with one goal a player clears
   or fails in 3 to 30 seconds. Take them from different parts of the game and
   with different verbs where the game allows. A moment is fair: the same
   start on every copy, cleared by playing well, never by luck alone.
2. Give each one a tag in `<head>`, beside the other `hub:` tags:
   `<meta name="hub:moment" content="ID VERB SECONDS GOAL">`, where ID is
   a short name for it, VERB the one word from the protocol's verbs that says
   what the player does, SECONDS how long it lasts, and GOAL what clears it, in
   plain words for someone who has never seen the game, at most 60
   characters.
3. Name `moments` in `hub:multiplayer` with its players, `moments 1-4`, and
   keep every mode it already names. A page with no `hub:multiplayer` gets one
   that names moments alone, `moments 1-4`: the mode its session tag names
   still plays as it did, and its other tags stay as they are.
   A page with no session tags, or `hub:session` 0, also gets `hub:session` 1,
   `hub:session-players` 1-4, `hub:session-mode` moments,
   `hub:session-goal` (how to win a round of moments, at most 60 characters)
   and `hub:session-howto` (the controls, at most 80 characters); if it has
   no session client, the tool has put one first in `<head>`.
4. Name moments in the game's `AIHub.connect()`: its `mode` lists every online
   mode the game plays, moments with them. A game that never connects calls
   `await AIHub.connect({ mode: 'moments', seats: [1, 4] })` when
   `AIHub.active` is true, before it builds anything.
5. When the round is moments (`info.mode` is `moments`, from `connect()`):
   skip the title, attract mode, menus, story and any travel; set up the moment
   `info.moment` names, straight away, as its goal describes; call
   `AIHub.ready()` as soon as it can start, with no prompt; and begin play only
   once `AIHub.time() >= 0`. Until then the moment waits, set up and still.
6. When the player clears the moment or fails it (the goal done, or the
   player out of it: caught, crashed, out of lives, off the course), call
   `AIHub.result({ won, time: AIHub.time() })` once, with `won` true or false,
   then stop: no game-over or level-complete screen, no next level. In
   `AIHub.on('time-up', …)`, report at once if it is still going: cleared when
   its goal is to last until time runs out, failed otherwise. In
   `AIHub.on('end', …)`, stop input and sound.
7. Every copy sets the moment up the same: take what the set-up draws (where
   things start, which enemies, their aim) from `AIHub.rng(info.moment)`,
   which gives the same numbers on every copy whenever it is called; a set-up
   code path that already uses `Math.random` may draw from that generator by
   setting `Math.random` to it while it runs and putting it back after. The
   client seeds `Math.random` too, but frames the game draws while it waits
   for its welcome have drawn on it a different number of times on each copy
   by then.
8. When `AIHub.active` is false, or the round is another mode, the game
   behaves exactly as before.

Don't add features, refactor, reformat, rename or upgrade anything, and don't
touch code these steps don't need: change at most {{budget}} lines. Never edit
the session client between its `/*! aihub-session` banner and its last line,
the names of the meta tags, or a bundled library (three.js, Rapier and the
like). Saved progress is already hidden in a session (the client gives the
game an empty storage): add no code for it. You are done when the game would
pass the checks the protocol describes; you need not run them, the hub does.

If the game has no three stretches it can open straight into, each with a goal
cleared or failed in seconds, change nothing and reply with one line:
`NO MOMENTS: <why>`.

Otherwise reply with: each moment's tag, how the game sets it up and how it is
cleared and failed, and every line you changed.

{{notes}}
