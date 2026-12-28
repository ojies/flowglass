import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const PAGES = ['/', '/etf-flows', '/holders', '/absorption', '/use', '/money', '/methods'];
for (const width of [360, 1440]) {
  for (const path of PAGES) {
    test(`${path} at ${width}px`, async ({ page }) => {
      const errors: string[] = [];
      page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
      page.on('pageerror', (e) => errors.push(e.message));
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path);
      await expect(page.locator('h1')).toHaveCount(1);

      const frames = page.locator('section.frame');
      const n = await frames.count();
      if (path !== '/methods') expect(n).toBeGreaterThanOrEqual(3);
      for (let i = 0; i < n; i++) {
        const frame = frames.nth(i);
        const marks = frame.locator('[data-line],[data-bar],[data-in],[data-money],[data-layer],.bar');
        expect(await marks.count(), `chart ${i} has marks`).toBeGreaterThan(0);
        await frame.locator('summary').click();
        expect(await frame.locator('tbody tr').count(), `chart ${i} has rows`).toBeGreaterThan(0);
        await frame.locator('summary').click();
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
      // Rows past the third repeat the same markup and take axe most of a minute.
      const axe = await new AxeBuilder({ page }).exclude('tbody tr:nth-child(n+4)').analyze();
      expect(axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${path.slice(1) || 'home'}-${width}.png`, fullPage: true });
      expect(errors).toEqual([]);
    });
  }
}
