# Fixed playtest circuit

The circuit now has one route through all nine normal levels:

**Money Pit → Motor Pool → Dead Air → Rotor Dome → Crossfire → The Furnace → Last Stand → The Vault → The House → Cash out.**

Every level advances through its north door. Its optional west secret door opens only after the existing performance requirement is met. A secret's south door returns to the cleared parent level; the player then continues north without skipping a level or receiving another sponsor gift. All ten themed rooms remain available through practice and developer tests, outside this circuit. Multiple main branches are deferred until further tuning.

The map shows nine numbered levels and eight arrows, with secret diamonds and progress states. It contains no themed rooms. The picker and Next Level buttons inspect details without travelling. Secret visits highlight their parent level; themed practice opens a circuit preview without a false current-level marker. Solo and co-op use the same route with no mode selector. Career circuit totals count nine normal levels and nine secrets while retaining older discovery data.

## Visual review

The shipped page was checked at 1280×720, 390×844, 320×568 and 667×375. All nine levels fit in each initial route view; names stay inside their nodes. On small screens the diagram appears first, and selecting a level scrolls to its rules. The room picker and Back button remain accessible above the scrolling content.

| View | Main menu | Route | Selected-level details |
| --- | --- | --- | --- |
| Desktop | [View](qa/desktop-menu.png) | [View](qa/desktop-map-route.png) | [View](qa/desktop-map-details.png) |
| Phone | [View](qa/phone-menu.png) | [View](qa/phone-map-route.png) | [View](qa/phone-map-details.png) |
| Small phone | [View](qa/small-phone-menu.png) | [View](qa/small-phone-map-route.png) | [View](qa/small-phone-map-details.png) |
| Landscape | [View](qa/landscape-menu.png) | [View](qa/landscape-map-route.png) | [View](qa/landscape-map-details.png) |

## Verification

- `npm run build` succeeds. Both production HTML files are byte-identical to the source, which retains LF line endings and has no exposed test API.
- `npm test`: all seven database/server checks passed. The initial browser run had 298 passes and two trace-file cleanup errors caused by overlapping test runs sharing the output directory. Both affected Haunted Hotel and Paint the Town tests passed in a separate output directory. No gameplay assertion failed in those two checks.
- The final five follow-up checks passed: the nine-level map in Chromium, mobile Chromium and WebKit; updated career progress with historical discoveries retained; and byte-identical production delivery. The added career check brings the total distinct browser checks verified to 301.
- `tests/circuit.spec.mjs` checks full solo and four-player runs with every secret missed, earned but skipped, and earned and visited. It crosses actual door transitions, verifies all nine normal levels and every return, rejects locked secrets and retired branches, and checks saved discoveries. A native WebRTC test traverses the entire route and all nine secrets while comparing host/client state.
- `tests/difficulty-feedback.spec.mjs` checks completion-only unlocks and every secret boundary, including hit, death, wipe, continue and timer failures. Existing practice and co-op tests remain passing.
- The shipped-page review checks map order, arrows, labels, layout, menu and lobby copy, and absence of test hooks. An actual offline `file:` launch opens the map and starts a normal run. No browser errors were observed. See [machine-readable review](qa/review.json).

Route tests use controlled room-completion fixtures so the complete route can be checked deterministically. They do not establish human difficulty or secret success rates; those remain playtesting questions.

Re-run the shipped-page review with the local dev server on port 3000:

```powershell
node design/playtest-circuit/verify.mjs
```

When another Playwright run is active, use a separate output directory for follow-up checks, for example `--output test-results/circuit-final`.
