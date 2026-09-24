# Legacy reference specs

One file per part of the previous one-file game (`js/game.js`, 9,367 lines), written and verified on 2026-09-23 to
rebuild it. Each spec gives exact numbers, text and data, and a line index into that file.

The legacy game is no longer in the working tree. Read it from git history:

```sh
git show b540185:js/game.js | sed -n '5163,5427p'   # the lines a spec cites
git show b540185:index.html
git show b540185:css/main.css
```

The rebuild follows these specs as a checklist, not as a contract: the owner chose an enhanced rebuild, so the new
code fixes the bugs listed in each spec's last section and improves on it where that was worth doing.
