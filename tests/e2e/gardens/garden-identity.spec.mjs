import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';

const storageState = JSON.parse(readFileSync(
  new URL('../../fixtures/sample-data.json', import.meta.url),
  'utf8',
));
const origin = storageState.origins.find(entry => entry.origin === 'http://localhost:5173');
const gardenDatabase = origin?.indexedDB?.find(db => db.name.startsWith('solace-garden-data-'));
const gardensStore = gardenDatabase?.stores?.find(store => store.name === 'gardens');

if (!gardensStore) {
  throw new Error('sample-data.json must contain the Gardens IndexedDB store.');
}

const timestamp = '2026-01-02T03:04:05.000Z';
const gardens = [
  {
    id: '00000000-0000-4000-8000-000000000065',
    name: 'Identity Test Garden',
    subtitle: 'South patio',
    icon: 'tree-fill',
    color: '#287D46',
  },
  {
    id: '00000000-0000-4000-8000-000000000066',
    name: 'Default Identity Test Garden',
    icon: null,
    color: null,
  },
  {
    id: '00000000-0000-4000-8000-000000000067',
    name: 'Custom Identity Test Garden',
    icon: 'alarm',
    color: '#12AB34',
  },
].map(garden => ({
  subtitle: null,
  description: null,
  typeIds: [],
  locationId: 'system-default-location',
  startDate: null,
  endDate: null,
  notes: null,
  status: 'planned',
  isClosed: false,
  thumbnailMediaId: null,
  layoutMediaId: null,
  createdAt: timestamp,
  updatedAt: timestamp,
  ...garden,
}));

gardensStore.records.push(...gardens.map(value => ({ value })));
test.use({ storageState });

const [garden, defaultGarden, customGarden] = gardens;

async function openGardenEditor(page, targetGarden = garden, viewport = null) {
  if (viewport) await page.setViewportSize(viewport);
  await page.goto(`/gardens/${targetGarden.id}/edit`, { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: `Edit ${targetGarden.name}`, level: 1, exact: true })).toBeVisible();
}

function identity(page) {
  return page.getByRole('region', { name: 'Visual Identity (optional)', exact: true });
}

function panel(page, title) {
  return identity(page).locator('details').filter({ has: page.getByText(title, { exact: true }) });
}

function choice(page, name) {
  return identity(page).getByRole('button', { name, exact: true });
}

async function expand(page, title) {
  const details = panel(page, title);
  await details.locator('summary').click();
  await expect(details).toHaveJSProperty('open', true);
}

async function uploadPhoto(page, dialog, file) {
  await dialog.getByRole('tab', { name: 'Upload', exact: true }).click();
  const opened = page.waitForEvent('filechooser');
  await dialog.getByRole('button', { name: 'Choose Photos', exact: true }).click();
  const picker = await opened;
  expect(picker.isMultiple()).toBe(true);
  await picker.setFiles(file);
}

async function expectIdentity(page, { color, icon }) {
  const badge = identity(page).locator('.garden-identity-badge');
  await expect.poll(() => badge.evaluate(element => (
    getComputedStyle(element).getPropertyValue('--garden-identity-color').trim()
  ))).toBe(color);
  await expect(badge.locator('i')).toHaveClass(new RegExp(`\\bbi-${icon}\\b`));
}

async function storedGarden(page, targetGarden) {
  return page.evaluate(({ databaseName, id }) => new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const database = request.result;
      const transaction = database.transaction('gardens', 'readonly');
      const recordRequest = transaction.objectStore('gardens').get(id);
      recordRequest.onerror = () => reject(recordRequest.error);
      recordRequest.onsuccess = () => resolve({
        name: recordRequest.result?.name,
        description: recordRequest.result?.description,
        icon: recordRequest.result?.icon,
        color: recordRequest.result?.color,
      });
      transaction.oncomplete = () => database.close();
      transaction.onerror = () => reject(transaction.error);
    };
  }), { databaseName: gardenDatabase.name, id: targetGarden.id });
}

const flower = 'Use flower1 icon';
const gold = 'Gold, #C99A27';
const defaults = { color: '#6B7280', icon: 'leaf-fill' };

async function finish(page, action, expected) {
  await page.getByRole('button', { name: action, exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/gardens/${expected.id}$`));
  const { name, description, icon, color } = expected;
  expect(await storedGarden(page, expected)).toEqual({ name, description, icon, color });
  await openGardenEditor(page, expected);
  await expect(page.locator('#edit-garden-name')).toHaveValue(name);
  await expect(page.locator('#edit-garden-description')).toHaveValue(description ?? '');
  await expectIdentity(page, { icon: icon ?? defaults.icon, color: color ?? defaults.color });
}

test('Visual Identity panels expand independently and remember only disclosure state', async ({ page }) => {
  await openGardenEditor(page);
  const icon = panel(page, 'Icon');
  const color = panel(page, 'Ring Color');
  await expect(icon).toHaveJSProperty('open', false);
  await expect(color).toHaveJSProperty('open', false);
  await expand(page, 'Cover Photo');
  await expand(page, 'Icon');
  await expand(page, 'Ring Color');
  await choice(page, flower).click();
  await choice(page, gold).click();
  await icon.locator('summary').click();
  await expect(icon.locator('summary')).toContainText('Flower 1');
  await expect(color).toHaveJSProperty('open', true);
  await expectIdentity(page, { icon: 'flower1', color: '#C99A27' });
  await finish(page, 'Cancel', garden);
  await expect(icon).toHaveJSProperty('open', false);
  await expect(color).toHaveJSProperty('open', true);
  await expect(color.locator('summary')).toContainText('Forest');
  await expect(panel(page, 'Cover Photo')).toHaveJSProperty('open', true);
});

test('unfinished identity and details survive reload and navigation until saved', async ({ page }) => {
  await openGardenEditor(page);
  const updated = { ...garden, name: 'Pending garden', color: '#C99A27' };
  await page.locator('#edit-garden-name').fill(updated.name);
  await expand(page, 'Ring Color');
  await choice(page, gold).click();
  await expect(page.getByText('Draft saved locally', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText(/We recovered unfinished edits/)).toBeVisible();
  await expect(page.locator('#edit-garden-name')).toHaveValue(updated.name);
  await expectIdentity(page, updated);
  await page.goto('/gardens');
  await expect(page.getByText(updated.name, { exact: true })).toHaveCount(0);
  expect(await storedGarden(page, garden)).toMatchObject({ name: garden.name, color: garden.color });
  await openGardenEditor(page);
  await expect(page.getByText(/We recovered unfinished edits/)).toBeVisible();
  await finish(page, 'Save Changes', updated);
  await expect(page.getByText(/We recovered unfinished edits/)).toHaveCount(0);
});

test('a competing tab cannot replace pending edits and Cancel discards the recovered version', async ({ page, context }) => {
  const other = await context.newPage();
  await openGardenEditor(page);
  await openGardenEditor(other);
  await page.locator('#edit-garden-name').fill('First tab');
  await expect(page.getByText('Draft saved locally', { exact: true })).toBeVisible();
  await other.locator('#edit-garden-name').fill('Second tab');
  await expect(other.getByText(/Unfinished edits changed in another tab/)).toBeVisible();
  await other.reload();
  await expect(other.locator('#edit-garden-name')).toHaveValue('First tab');
  await finish(other, 'Cancel', garden);
  await expect(other.getByText(/We recovered unfinished edits/)).toHaveCount(0);
});

test('Save Changes commits details and both selections together', async ({ page }) => {
  await openGardenEditor(page);
  const updated = { ...garden, name: 'Updated Garden', description: 'New beds', icon: 'flower1', color: '#C99A27' };
  await page.locator('#edit-garden-name').fill(updated.name);
  await page.locator('#edit-garden-description').fill(updated.description);
  await expand(page, 'Ring Color');
  await choice(page, gold).click();
  await expand(page, 'Icon');
  await choice(page, flower).click();
  await expectIdentity(page, updated);
  expect(await storedGarden(page, garden)).toMatchObject({
    name: garden.name, description: null, icon: garden.icon, color: garden.color,
  });
  await finish(page, 'Save Changes', updated);
});

for (const [title, selection, patch] of [
  ['Icon', flower, { icon: 'flower1' }],
  ['Ring Color', gold, { color: '#C99A27' }],
  ['Icon', 'Reset Icon', { icon: null }],
  ['Ring Color', 'Reset Color', { color: null }],
]) {
  test(`${selection} preserves the other identity value`, async ({ page }) => {
    await openGardenEditor(page);
    await expand(page, title);
    await choice(page, selection).click();
    await finish(page, 'Save Changes', { ...garden, ...patch });
  });
}

test('saving without changes preserves custom values', async ({ page }) => {
  await openGardenEditor(page, customGarden);
  await finish(page, 'Save Changes', customGarden);
});

for (const original of [defaultGarden, customGarden]) {
  test(`Cancel discards all edits to ${original.name}`, async ({ page }) => {
    await openGardenEditor(page, original);
    await page.locator('#edit-garden-name').fill('Uncommitted');
    await page.locator('#edit-garden-description').fill('Discard this');
    await expand(page, 'Ring Color');
    await choice(page, gold).click();
    await expand(page, 'Icon');
    await choice(page, flower).click();
    await expectIdentity(page, { icon: 'flower1', color: '#C99A27' });
    await finish(page, 'Cancel', original);
    await expect(choice(page, gold)).toHaveAttribute('aria-pressed', 'false');
    await expect(choice(page, flower)).toHaveAttribute('aria-pressed', 'false');
  });
}

test('independent resets update the preview and can be cancelled together', async ({ page }) => {
  await openGardenEditor(page);
  await expand(page, 'Icon');
  await expand(page, 'Ring Color');
  await choice(page, flower).click();
  await choice(page, gold).click();
  await choice(page, 'Reset Color').click();
  await expect(choice(page, 'Reset Color')).toBeDisabled();
  await expect(choice(page, gold)).toHaveAttribute('aria-pressed', 'false');
  await expectIdentity(page, { color: defaults.color, icon: 'flower1' });
  await choice(page, 'Reset Icon').click();
  await expect(choice(page, 'Reset Icon')).toBeDisabled();
  await expect(choice(page, flower)).toHaveAttribute('aria-pressed', 'false');
  await expectIdentity(page, defaults);
  await finish(page, 'Cancel', garden);
});

test('invalid custom icon blocks saving until corrected, including custom color edits', async ({ page }) => {
  await openGardenEditor(page);
  await expand(page, 'Icon');
  const input = identity(page).getByLabel('Bootstrap Icon name', { exact: true });
  await expect(input).toBeHidden();
  await choice(page, 'Custom Icon').click();
  await input.fill('not-a-bootstrap-icon');
  await expect(input).toHaveAttribute('aria-invalid', 'true');
  await expect(input).toHaveAccessibleDescription('Invalid Bootstrap icon');
  const save = page.getByRole('button', { name: 'Save Changes', exact: true });
  await expect(save).toBeDisabled();
  await expand(page, 'Ring Color');
  await choice(page, 'Custom').click();
  const picker = identity(page).getByLabel('Custom Ring Color', { exact: true });
  await expect(picker).toHaveAttribute('type', 'color');
  await expect(picker).toHaveValue('#287d46');
  await picker.fill('#12ab34');
  await expectIdentity(page, { icon: defaults.icon, color: '#12AB34' });
  await expect(save).toBeDisabled();
  await input.fill('bi-alarm');
  await expect(input).not.toHaveClass(/is-invalid/);
  await expect(save).toBeEnabled();
  await finish(page, 'Save Changes', { ...garden, icon: 'alarm', color: '#12AB34' });
  await choice(page, 'Custom Icon').click();
  await expect(input).toHaveValue('alarm');
});

test('mobile palettes fit two colors per row and keep chevrons aligned and saving reachable', async ({ page }) => {
  await openGardenEditor(page, garden, { width: 390, height: 844 });
  await expand(page, 'Icon');
  await expand(page, 'Ring Color');
  await choice(page, 'Use 9-circle-fill icon').click();
  await choice(page, gold).click();
  const colors = identity(page).locator('.garden-identity-option--color');
  const [first, second, third] = await colors.evaluateAll(buttons =>
    buttons.slice(0, 3).map(button => button.getBoundingClientRect().toJSON()));
  expect(first.y).toBe(second.y);
  expect(second.x).toBeGreaterThan(first.x);
  expect(third.y).toBeGreaterThan(first.y);
  expect(third.x).toBe(first.x);
  for (const title of ['Icon', 'Ring Color', 'Cover Photo']) {
    const summary = panel(page, title).locator('summary');
    await expect(summary.locator('.accordion-icon')).toBeVisible();
    const alignment = await summary.evaluate(element => {
      const arrow = element.querySelector('.accordion-icon');
      const label = element.querySelector('.garden-create__accordion-title');
      const rect = element.getBoundingClientRect();
      const arrowRect = arrow.getBoundingClientRect();
      const labelRect = label.getBoundingClientRect();
      const arrowCenterY = arrowRect.y + arrowRect.height / 2;
      const paddingRight = parseFloat(getComputedStyle(element).paddingRight);
      const sharedOffsetParent = arrow.offsetParent === element.offsetParent;
      const expectedRight = element.offsetLeft + element.offsetWidth - paddingRight;
      const layoutRight = arrow.offsetLeft + arrow.offsetWidth;
      const rightDelta = layoutRight - expectedRight;
      const verticalDelta = arrowCenterY - rect.y - rect.height / 2;
      const labelRowDelta = arrowCenterY - labelRect.y - labelRect.height / 2;
      const details = value => Math.round(value * 100) / 100;
      return {
        aligned: sharedOffsetParent
          && Math.abs(rightDelta) < 2
          && Math.abs(verticalDelta) < 2
          && Math.abs(labelRowDelta) < 2,
        header: { x: details(rect.x), y: details(rect.y), width: details(rect.width), height: details(rect.height) },
        label: { x: details(labelRect.x), y: details(labelRect.y), width: details(labelRect.width), height: details(labelRect.height) },
        chevron: {
          x: details(arrowRect.x),
          y: details(arrowRect.y),
          width: details(arrowRect.width),
          height: details(arrowRect.height),
          layoutRight: details(layoutRight),
          sharedOffsetParent,
          transform: getComputedStyle(arrow).transform,
        },
        deltas: {
          layoutRight: details(rightDelta),
          transformedBoundingRight: details(arrowRect.right - rect.right + paddingRight),
          verticalCenter: details(verticalDelta),
          labelRowCenter: details(labelRowDelta),
        },
      };
    });
    expect(alignment.aligned, `${title} accordion chevron alignment at 390x844: ${JSON.stringify(alignment)}`).toBe(true);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  const save = page.getByRole('button', { name: 'Save Changes', exact: true });
  await save.scrollIntoViewIfNeeded();
  await expect(save).toBeInViewport();
  await finish(page, 'Save Changes', { ...garden, icon: '9-circle-fill', color: '#C99A27' });
});

test('Cover Photo selection stages the reference until Save Changes', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'mediaDevices', { value: undefined }));
  await openGardenEditor(page);
  const cover = panel(page, 'Cover Photo');
  const summary = cover.locator('summary');
  await expect(summary.locator('.garden-create__accordion-title')).toHaveText('Cover Photo');
  await expect(summary.locator('.garden-cover-summary')).toHaveText('Choose photo');
  await expand(page, 'Cover Photo');
  const preview = cover.getByAltText('Selected photo');
  const dialog = page.getByRole('dialog', { name: 'Choose a cover' });
  const firstPhoto = 'public/assets/icons/android-chrome-192x192.png';
  const secondPhoto = 'public/assets/icons/favicon-32x32.png';

  async function selectCameraPhoto(file) {
    const opened = page.waitForEvent('filechooser');
    await choice(page, 'Take Photo').click();
    const picker = await opened;
    expect(picker.isMultiple()).toBe(false);
    expect(await picker.element().getAttribute('capture')).toBe('environment');
    await picker.setFiles(file);
  }

  await expect(preview).toHaveCount(0);
  await choice(page, 'Choose Photo').click();
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Use photo', exact: true })).toBeDisabled();
  await uploadPhoto(page, dialog, firstPhoto);
  await expect(dialog.getByRole('tab', { name: 'Media Library', exact: true })).toHaveAttribute('aria-selected', 'true');
  const firstTile = dialog.getByRole('button', { name: 'android-chrome-192x192.png', exact: true });
  await expect(firstTile).toHaveAttribute('aria-pressed', 'true');
  await dialog.getByRole('button', { name: 'Use photo', exact: true }).click();
  await expect(preview).toBeVisible();
  await expect(summary.locator('.garden-cover-summary')).toHaveText('Photo selected');
  await expect(cover.locator('.garden-cover-preview').getByAltText('Selected photo')).toBeVisible();
  await expect(dialog).toBeHidden();
  await finish(page, 'Cancel', garden);
  await expect(preview).toHaveCount(0);

  await expect(panel(page, 'Cover Photo').locator('summary .garden-cover-summary')).toHaveText('Choose photo');
  await choice(page, 'Choose Photo').click();
  await expect(dialog).toBeVisible();
  const libraryPhoto = dialog.getByRole('button', { name: 'android-chrome-192x192.png', exact: true });
  await expect(libraryPhoto).toBeVisible();
  await libraryPhoto.click();
  await expect(libraryPhoto).toHaveAttribute('aria-pressed', 'true');
  await dialog.getByRole('button', { name: 'Use photo', exact: true }).click();
  await expect(preview).toBeVisible();
  const original = await preview.getAttribute('src');
  await choice(page, 'Replace Photo').click();
  await expect(dialog).toBeVisible();
  await uploadPhoto(page, dialog, secondPhoto);
  await expect(dialog.getByRole('tab', { name: 'Media Library', exact: true })).toHaveAttribute('aria-selected', 'true');
  const secondTile = dialog.getByRole('button', { name: 'favicon-32x32.png', exact: true });
  await expect(secondTile).toHaveAttribute('aria-pressed', 'true');
  await dialog.getByRole('button', { name: 'Use photo', exact: true }).click();
  await expect(preview).toBeVisible();
  await expect(preview).not.toHaveAttribute('src', original);

  const replaced = await preview.getAttribute('src');
  await choice(page, 'Replace Photo').click();
  await expect(dialog).toBeVisible();
  await uploadPhoto(page, dialog, { name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('invalid') });
  await expect(dialog.locator('.picker-results')).toContainText('broken.png');
  await expect(dialog.locator('.picker-results')).toContainText('Unsupported file format.');
  await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(preview).toHaveAttribute('src', replaced);

  if (await page.evaluate(() => 'capture' in HTMLInputElement.prototype)) {
    await selectCameraPhoto(firstPhoto);
    await expect(preview).toBeVisible();
    await expect(preview).not.toHaveAttribute('src', replaced);
  }
  await finish(page, 'Save Changes', garden);
  await expect(preview).toBeVisible();
  await page.goto('/gardens');
  const card = page.locator(`a.garden-card[href="/gardens/${garden.id}"]`);
  await card.scrollIntoViewIfNeeded();
  await expect(card.locator('img')).toHaveAttribute('src', /^blob:/);
  await expect(card.locator('.garden-identity-badge .bi-tree-fill')).toBeAttached();
  await page.setViewportSize({ width: 1280, height: 900 });
  await card.click();
  const detail = page.getByRole('region', { name: 'Garden details' });
  const picture = detail.getByAltText(`Garden photo for ${garden.name}`);
  await expect(picture).toBeVisible();
  await expect(picture).toHaveAttribute('src', /^blob:/);
  await expect(picture).toHaveCSS('object-fit', 'contain');
  await expect(detail.locator('.garden-identity-badge .bi-tree-fill')).toBeAttached();
  await page.evaluate(() => document.fonts.ready);
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 900 });
    const badge = await detail.locator('.garden-identity-badge').boundingBox();
    const title = await detail.locator('.page-header__title-text').boundingBox();
    const subtitle = await detail.getByText(garden.subtitle, { exact: true }).boundingBox();
    expect(Math.abs(title.x - subtitle.x)).toBeLessThan(2);
    expect(Math.abs(badge.y + badge.height / 2 - (title.y + subtitle.y + subtitle.height) / 2)).toBeLessThan(2);
    const imageBox = await picture.boundingBox();
    const facts = await detail.locator('.garden-facts').boundingBox();
    if (width === 1280) {
      expect(imageBox.width).toBeGreaterThanOrEqual(200);
      expect(imageBox.width).toBeLessThanOrEqual(250);
      expect(imageBox.x + imageBox.width).toBeLessThan(facts.x);
    } else {
      expect(imageBox.y + imageBox.height).toBeLessThan(facts.y);
    }
  }
  await openGardenEditor(page);
  await choice(page, 'Remove Photo').click();
  await expect(choice(page, 'Choose Photo')).toBeFocused();
  await finish(page, 'Save Changes', garden);
  await expect(preview).toHaveCount(0);
  await page.goto('/gardens');
  await expect(card.locator('img')).toHaveAttribute('src', /placeholders\/tools\.svg$/);
  await card.click();
  await expect(detail.locator('.garden-detail__photo img')).toHaveAttribute('src', /placeholders\/tools\.svg$/);
});

test('camera reviews before selection, releases tracks and offers fallback after denial', async ({ page }) => {
  await page.addInitScript(() => {
    window.cameraTracks = [];
    Object.defineProperty(navigator, 'mediaDevices', { value: {
      async getUserMedia() {
        if (window.cameraTracks.length === 2) throw new DOMException('', 'NotAllowedError');
        const canvas = document.createElement('canvas');
        canvas.width = 640;
        canvas.height = 480;
        const stream = canvas.captureStream(15);
        canvas.getContext('2d').fillRect(0, 0, 640, 480);
        window.cameraTracks.push(...stream.getTracks());
        return stream;
      },
    } });
  });
  await openGardenEditor(page, garden, { width: 390, height: 844 });
  await expand(page, 'Cover Photo');
  const dialog = page.getByRole('dialog', { name: 'In-app camera' });
  const action = name => dialog.getByRole('button', { name, exact: true });
  const preview = panel(page, 'Cover Photo').getByAltText('Selected photo');
  await choice(page, 'Take Photo').click();
  for (const [width, height] of [[390, 844], [844, 390]]) {
    await page.setViewportSize({ width, height });
    await expect(action('Capture Photo')).toBeInViewport({ ratio: 1 });
    await expect(dialog.locator('video')).toHaveCSS('object-fit', 'contain');
    await action('Capture Photo').click();
    await expect(dialog.getByAltText('Captured photograph')).toBeVisible();
    await expect(action('Use Photo')).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => window.cameraTracks.every(track => track.readyState === 'ended'))).toBe(true);
    await expect(preview).toHaveCount(0);
    if (width === 390) await action('Retake').click();
  }
  await action('Use Photo').click();
  await expect(preview).toBeVisible();
  const previous = await preview.getAttribute('src');
  await choice(page, 'Take Photo').click();
  await expect(dialog.getByRole('alert')).toContainText('Camera access blocked');
  await expect(action('Choose Photo')).toBeEnabled();
  await action('Cancel').click();
  await expect(dialog).toBeHidden();
  await expect(preview).toHaveAttribute('src', previous);
});
