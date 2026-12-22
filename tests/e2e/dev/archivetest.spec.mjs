import { test, expect } from '@playwright/test';
import { readFile, stat } from 'node:fs/promises';

// Read-only observation of all existing databases includes the control pointer.
// The bench itself never opens another handle or exposes records for this test.
async function databaseContents(page) {
  return page.evaluate(async () => {
    const names = (await indexedDB.databases()).map(({ name }) => name).sort();
    return Promise.all(names.map(async (name) => {
      const db = await new Promise((resolve, reject) => {
        const request = indexedDB.open(name);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      try {
        return [name, await Promise.all([...db.objectStoreNames].map((store) => new Promise((resolve, reject) => {
          const request = db.transaction(store, 'readonly').objectStore(store).getAll();
          request.onsuccess = () => resolve([store, request.result]);
          request.onerror = () => reject(request.error);
        })))];
      } finally { db.close(); }
    }));
  });
}

for (const populated of [true, false]) {
  test.describe(populated ? 'canonical SGA Test Bench' : 'minimal SGA Test Bench', () => {
    test.use({ storageState: populated ? 'tests/fixtures/sample-data.json' : { cookies: [], origins: [] }, viewport: { width: 390, height: 844 } });
    test('direct navigation, capture, generation, repeated download and unchanged source', async ({ page }, testInfo) => {
      await page.goto('/dev/archivetest');
      await expect(page.getByRole('heading', { name: 'SGA Test Bench', exact: true })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Generate SGA', exact: true })).toBeDisabled();
      const before = await databaseContents(page);
      await page.getByRole('button', { name: 'Capture Snapshot', exact: true }).click();
      await expect(page.getByTestId('snapshot-total')).toHaveText(populated ? '240' : '9');
      await expect(page.locator('tbody tr')).toHaveCount(10);
      await page.getByRole('button', { name: 'Generate SGA', exact: true }).click();
      await expect(page.getByRole('heading', { name: 'Generated archive', exact: true })).toBeVisible();
      if (populated) await expect(page.locator('pre').filter({ hasText: 'STALE_TEMPLATE_LOCATION' })).toHaveCount(1);
      else await expect(page.getByText('No validation warnings.')).toBeVisible();
      await page.getByText('Manifest preview (formatted JSON)', { exact: true }).click();
      const manifest = JSON.parse(await page.locator('details pre').textContent());
      expect(manifest.files).toHaveLength(11);
      for (const store of ['media', 'gardenMedia', 'tags']) {
        expect(manifest.files).toContainEqual({ path: `data/${store}.json`, bytes: 2, recordCount: 0 });
      }
      expect(manifest.storage.mediaBytes).toBe(0);
      expect(manifest.files.reduce((total, file) => total + (file.recordCount ?? 0), 0)).toBe(populated ? 240 : 9);
      let firstDownload;
      for (let index = 0; index < 2; index++) {
        if (index === 1) await page.setViewportSize({ width: 1280, height: 900 });
        const pending = page.waitForEvent('download');
        await page.getByRole('button', { name: 'Download SGA', exact: true }).click();
        const download = await pending;
        expect(download.suggestedFilename()).toMatch(/^solace_garden_backup_\d{4}-\d{2}-\d{2}_\d{6}\.sga$/);
        const output = testInfo.outputPath(`generated-${index}.sga`);
        await download.saveAs(output);
        expect((await stat(output)).size).toBeGreaterThan(0);
        const downloadedBytes = await readFile(output);
        if (firstDownload) expect(downloadedBytes.equals(firstDownload)).toBe(true);
        else firstDownload = downloadedBytes;
        expect(await download.failure()).toBeNull();
      }
      expect(await databaseContents(page)).toEqual(before);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      await page.getByRole('link', { name: 'Return to Garden', exact: true }).click();
      await expect(page.locator('.app-shell')).toBeVisible();
      await page.goto('/gardens');
      await expect(page.locator('.app-shell')).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Gardens', exact: true })).toBeVisible();
    });
  });
}
