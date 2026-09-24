# 0002 Token budget ratio

**Decision.** Budgets count tokens as bytes ÷ 3.2, a conservative estimate for dense TypeScript (bytes ÷ 4
undercounts code). No tokenizer is available offline; recalibrate when one is.

**Check.** `tools/budget.mjs --check` in the gate (40,000 tokens per innermost folder load set, 3,000 per contract).
