import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';

const sampleStorageState = JSON.parse(readFileSync(
  new URL('../../fixtures/sample-data.json', import.meta.url),
  'utf8',
));

const beeGardenId = '0453aca3-cf6a-4471-b154-d895defbeba8';
const patioTomatoGardenId = 'da6921c5-4143-446e-bc15-000cb53a689d';
const missingLocationId = '191ed7fe-cf2d-489a-9e19-00338eb5487a';
const fallbackTemplateId = '4cd0b635-e8b3-465b-9cc3-cf2df959eabd';

function storageStateWithDeletedLocationTemplate() {
  const state = structuredClone(sampleStorageState);
  const origin = state.origins.find(({ origin: value }) => value === 'http://localhost:5173');
  const database = origin?.indexedDB.find(({ name }) => name.startsWith('solace-garden-data-'));
  const locations = database?.stores.find(({ name }) => name === 'locations');
  const templates = database?.stores.find(({ name }) => name === 'gardenTemplates');
  if (!locations || !templates) {
    throw new Error('sample-data.json must contain Locations and Garden Templates stores.');
  }

  const fallbackTemplate = templates.records.find(({ value }) => value.id === fallbackTemplateId)?.value;
  if (!fallbackTemplate || fallbackTemplate.configuration.locationId !== missingLocationId) {
    throw new Error('sample-data.json must contain TP-009 with its intentional missing Location reference.');
  }

  locations.records.push({
    value: {
      id: missingLocationId,
      name: 'Temporary Garden',
      hardinessZone: '7b',
      isSystemDefault: false,
      createdAt: fallbackTemplate.createdAt,
      updatedAt: fallbackTemplate.updatedAt,
    },
  });
  return state;
}

test.describe('Garden Template management and application', () => {
  test.use({ storageState: sampleStorageState });

  test('saves, reloads, and deletes a Template without changing its source Garden', async ({ page }) => {
    const templateName = `Playwright Template ${Date.now()}`;
    const sourcePath = `/gardens/${beeGardenId}`;

    await page.goto(sourcePath);
    await expect(page.getByRole('heading', { name: 'The Bee Garden', level: 1 })).toBeVisible();
    await page.getByRole('button', { name: 'Save as Template' }).click();

    const saveDialog = page.getByRole('dialog', { name: 'Save as Template' });
    await expect(saveDialog).toBeVisible();
    await saveDialog.getByRole('textbox', { name: 'Template name' }).fill(templateName);
    await saveDialog.getByRole('button', { name: 'Save Template' }).click();
    await expect(page.getByRole('status')).toContainText(`Template “${templateName}” was saved.`);

    await page.goto('/templates');
    const savedTemplate = page.getByRole('list', { name: 'Saved Templates' })
      .getByRole('listitem')
      .filter({ has: page.getByRole('heading', { name: templateName, exact: true }) });
    await expect(savedTemplate).toContainText('The Bee Garden');
    await expect(savedTemplate).toContainText('A continuing mixed planting with peonies');

    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { name: templateName, exact: true })).toBeVisible();

    await savedTemplate.getByRole('button', { name: 'Delete Template' }).click();
    const deleteDialog = page.getByRole('dialog', { name: 'Permanently delete Template?' });
    await expect(deleteDialog).toContainText('The source Garden and other records will not be deleted.');
    await deleteDialog.getByRole('button', { name: 'Delete Template' }).click();
    await expect(page.getByRole('status')).toContainText(
      `Template “${templateName}” was permanently deleted. Existing Gardens were not changed.`,
    );
    await expect(savedTemplate).toHaveCount(0);

    await page.goto(sourcePath);
    await expect(page.getByRole('heading', { name: 'The Bee Garden', level: 1 })).toBeVisible();
    await expect(page.getByText(/A continuing mixed planting with peonies/)).toBeVisible();
    await expect(page.locator('.garden-facts').getByText('Active', { exact: true })).toBeVisible();
    await expect(page.locator('.garden-facts').getByText('Home', { exact: true })).toBeVisible();
    await expect(page.locator('.garden-facts').getByText('In-Ground, Outdoor', { exact: true })).toBeVisible();
  });

  test('applies and edits a Template into an independent Garden that persists after reload', async ({ page }) => {
    const gardenName = `Playwright Template Garden ${Date.now()}`;
    const sourceGardenPath = `/gardens/${patioTomatoGardenId}`;

    await page.goto('/gardens/new');
    await expect(page.getByRole('heading', { name: 'Choose how to begin', level: 1 })).toBeVisible();
    await page.getByLabel('Saved Template').selectOption({
      label: 'Patio Tomato Container — Tomato',
    });
    await page.getByRole('link', { name: 'Use with Advanced' }).click();
    await expect(page.getByRole('heading', { name: 'Advanced Garden Creation', level: 1 })).toBeVisible();

    await expect(page.getByRole('textbox', { name: 'Garden name' })).toHaveValue('Tomato');
    await expect(page.getByRole('textbox', { name: 'Description (optional)' })).toHaveValue(
      'Start seed under protection; transplant on 2025-04-27. Tomato container T1. Exposed container; deer protection as needed.',
    );
    await expect(page.getByLabel('Geographic Location', { exact: true })).toHaveValue('system-default-location');
    await expect(page.getByRole('checkbox', { name: /Container/ })).toBeChecked();
    await expect(page.getByRole('checkbox', { name: /Outdoor/ })).toBeChecked();

    await page.getByRole('textbox', { name: 'Garden name' }).fill(gardenName);
    await page.getByRole('button', { name: 'Create Garden' }).click();
    await expect(page.getByRole('heading', { name: gardenName, level: 1 })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Tomato', level: 1 })).toHaveCount(0);
    await expect(page.locator('.garden-facts').getByText('Planned', { exact: true })).toBeVisible();
    await expect(page.locator('.garden-facts').getByText('Home', { exact: true })).toBeVisible();
    await expect(page.locator('.garden-facts').getByText('Container, Outdoor', { exact: true })).toBeVisible();
    await expect(page.getByText(/Start seed under protection; transplant on 2025-04-27/)).toBeVisible();

    const createdGardenPath = new URL(page.url()).pathname;
    const createdGardenId = createdGardenPath.split('/').at(-1);
    expect(createdGardenPath).toMatch(/^\/gardens\/[0-9a-f-]+$/);
    expect(createdGardenId).not.toBe(patioTomatoGardenId);

    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { name: gardenName, level: 1 })).toBeVisible();
    await expect(page.locator('.garden-facts').getByText('Planned', { exact: true })).toBeVisible();
    await expect(page.locator('.garden-facts').getByText('Container, Outdoor', { exact: true })).toBeVisible();
    await expect(page.getByText(/Start seed under protection; transplant on 2025-04-27/)).toBeVisible();

    await page.goto('/templates');
    const originalTemplate = page.getByRole('list', { name: 'Saved Templates' })
      .getByRole('listitem')
      .filter({ has: page.getByRole('heading', { name: 'Patio Tomato Container', exact: true }) });
    await expect(originalTemplate).toContainText('Tomato');
    await expect(originalTemplate).toContainText('Start seed under protection; transplant on 2025-04-27');

    await page.goto(sourceGardenPath);
    await expect(page.getByRole('heading', { name: 'Tomato', level: 1 })).toBeVisible();
    await expect(page.getByText(/Start seed under protection; transplant on 2025-04-27/)).toBeVisible();
    await expect(page.locator('.garden-facts').getByText('Completed', { exact: true })).toBeVisible();
  });
});

test.describe('Garden Template missing-Location fallback', () => {
  test.use({ storageState: storageStateWithDeletedLocationTemplate() });

  test('deletes a Template-only Location and applies the Template using Default with an explanation', async ({ page }) => {
    await page.goto('/locations');
    const locationCard = page.getByRole('list', { name: 'Saved Locations' })
      .getByRole('listitem')
      .filter({ has: page.getByRole('heading', { name: 'Temporary Garden', exact: true }) });
    await expect(locationCard).toBeVisible();
    page.once('dialog', (dialog) => dialog.accept());
    await locationCard.getByRole('button', { name: 'Delete' }).click();
    await expect(locationCard).toHaveCount(0);

    await page.goto('/gardens/new');
    await expect(page.getByRole('heading', { name: 'Choose how to begin', level: 1 })).toBeVisible();
    await page.getByLabel('Saved Template').selectOption({
      label: 'Temporary Garden Setup — Temporary Garden',
    });
    await page.getByRole('link', { name: 'Use with Advanced' }).click();
    await expect(page.getByRole('heading', { name: 'Advanced Garden Creation', level: 1 })).toBeVisible();
    await expect(page.getByRole('status').filter({
      hasText: 'The Template’s saved Location is no longer available, so Default Location was selected.',
    })).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'Garden name' })).toHaveValue('Temporary Garden');
    await expect(page.getByRole('textbox', { name: 'Description (optional)' })).toHaveValue(
      'Temporary location fallback test.',
    );
    await expect(page.getByLabel('Geographic Location', { exact: true })).toHaveValue('system-default-location');

    const gardenName = `Playwright Fallback Garden ${Date.now()}`;
    await page.getByRole('textbox', { name: 'Garden name' }).fill(gardenName);
    await page.getByRole('button', { name: 'Create Garden' }).click();
    await expect(page.getByRole('heading', { name: gardenName, level: 1 })).toBeVisible();
    await expect(page.locator('.garden-facts').getByText('Home', { exact: true })).toBeVisible();

    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { name: gardenName, level: 1 })).toBeVisible();
    await expect(page.locator('.garden-facts').getByText('Home', { exact: true })).toBeVisible();
  });
});
