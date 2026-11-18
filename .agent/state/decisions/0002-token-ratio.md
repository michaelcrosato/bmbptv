# 0002 Token budgets: ratio and what counts

**Decision.** Budgets count tokens as bytes ÷ 3.2, a conservative estimate for dense TypeScript (bytes ÷ 4
undercounts code). No tokenizer is available offline; recalibrate when one is.

A folder's load set is its own code and tests (not `*.data.ts`), every contract file it imports, and what those
contracts publish: whole files for type re-exports, but only the exported declaration lines of files re-exported for
their values (an agent reads the signature, not the body). Keep shared types in type-only files so contracts stay
small. The room registries (`room-sims.ts`, `room-views.ts`) only list rooms, so their imports count as signatures.

**Check.** `tools/budget.mjs --check` in the gate (100,000 tokens per innermost folder load set, 6,000 per contract since
decision 0015; 40,000 and 3,000 before).
