# Big Money Big Prizes TV — The Broadcast Circuit

The game as separate files: markup, styles, game code, and assets.

## Run it

Browsers only let the game read its audio files over `http://`. Opening `index.html`
straight from disk shows the game, but the voices do not load and the music is silent.
Start the bundled server (Node 18+, no install step):

```sh
node serve.mjs            # http://127.0.0.1:27182/
node serve.mjs 27192      # another port
HOST=0.0.0.0 node serve.mjs   # reachable from a phone on the same network
```

Any static file server works too, for example `python3 -m http.server 27182`.

## Making changes

The game is built with Claude Code. Every time Claude finishes a turn, the tests run
(a few seconds). If they pass, the work is saved as a git commit, called a checkpoint,
automatically. If they fail, Claude sees why and fixes it first. `CLAUDE.md` holds the
working rules Claude reads at the start of each session.

```sh
npm install           # once, after cloning: installs the test tools
npm test              # run the tests
npm run history       # list recent checkpoints
npm run undo          # step back one checkpoint (run again to undo the undo)
npm run checkpoint    # test and save your own edits as a checkpoint
```

To go further back, ask Claude, for example: "roll back to before the menu change".
Inside a Claude Code session, `/rewind` (or pressing Esc twice) also restores earlier file
edits from that session.

## Layout

```
index.html                 page markup; links the stylesheets and the game script
css/                       stylesheets, in the order the page loads them
  main.css                 base layout, cabinet, HUD, overlays
  responsive-layout.css    full-window layout for every screen size, compact HUD
  expansion.css            starting-perk screen, vehicle exit button
  circuit.css              circuit map
  coop-lobby.css           online co-op lobby
  geometry.css             geometry room
  dev.css                  developer panel
  timed-protection.css     pickup protection indicator
  records.css              player records (loaded in <body> so it cascades after runtime styles)
js/game.js                 all game code
assets/
  music/circuit-1.mp3      background music (<audio id="gameMusic"> in index.html)
  audio/voices/*.mp3       host lines        (VOICES in js/game.js)
  audio/announcer/*.mp3    announcer clips   (ANNOUNCER_RECORDINGS in js/game.js)
  fonts/luckiest-guy.ttf   display font, "Showtime" in CSS (SHOW_ASSETS.font)
  licenses/                Luckiest Guy (Apache 2.0) and Phosphor Icons (MIT)
cloud-config.json          player-record sync config; sign-in stays off while "enabled" is false
serve.mjs                  small static server for local play
CLAUDE.md                  working rules for Claude Code sessions
.claude/settings.json      the checkpoint hook and Claude's command permissions
scripts/                   checkpoint.mjs (test, then commit) and undo.mjs
tests/                     static checks and browser smoke tests (Playwright)
package.json               npm commands and the test tool
```

To change an asset, replace the file and keep its name, or update its path in
`js/game.js` (or in `index.html` for the music).

## Audio encoding

All audio is mono MP3, which every browser plays. The music and the crowd cheer were stereo
files with identical left and right channels, so mono loses nothing. To add or replace audio
the same way:

```sh
# Music: LAME VBR quality 4 (~80 kbps mono). The pan keeps the level of a stereo source;
# ffmpeg's default -ac 1 downmix is 3 dB louder and can clip.
ffmpeg -i source.wav -af "pan=mono|c0=0.5*c0+0.5*c1" -c:a libmp3lame -q:a 4 assets/music/name.mp3

# Voice clips: LAME VBR quality 2 (~95 kbps mono). Mono sources need no -af.
ffmpeg -i source.wav -c:a libmp3lame -q:a 2 assets/audio/announcer/name.mp3
```

The announcer clips came from supplied WAV recordings; `ANNOUNCER_CLIP_INFO` in
`js/game.js` records each source file's name and SHA-256.

The pixel font, in-game sprites, item icons, and sound effects are drawn and synthesized
by code in `js/game.js`; they have no files. The title and menu art is drawn the same way:
`drawShowArt()` in `js/game.js` paints the stage, host, logos, and paper texture with the
game's sprite and font helpers at load, and the page enlarges them without smoothing.
