# 0003 Import boundaries are a short script, not an ESLint plugin

**Decision.** `tools/boundaries.mjs` holds the allowed-imports table (AGENTS.md 1.4) and checks that other folders are
used only through their contract files. One table, one clear message per problem, no plugin to update.

**Check.** The gate's `boundaries` stage.
