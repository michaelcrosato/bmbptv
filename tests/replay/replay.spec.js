import { test, expect } from '@playwright/test';
import { SCENARIOS } from './scenarios.js';
import { compareToGolden, readGolden, runScenario, writeGolden } from './harness.js';

const BLESS = process.env.BMBP_BLESS === '1';

for (const sc of SCENARIOS) {
  const tags = (sc.tags ?? []).map((t) => `@${t}`).join(' ');
  test(`replay ${sc.name} ${tags}`.trim(), async ({ page }) => {
    test.setTimeout(sc.timeout ?? 120_000);
    const result = await runScenario(page, sc);
    if (BLESS) {
      expect(result.errors, 'a golden may not record page errors').toEqual([]);
      writeGolden(result);
      return;
    }
    const problem = compareToGolden(result, readGolden(sc.name));
    expect(problem, problem ?? '').toBeNull();
  });
}
