import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { build, preview } from 'vite';

const root = await mkdtemp(join(tmpdir(), 'coinbook-mobile-'));
let server;
let browser;

async function openLedger(context, url) {
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(url);
  await page.locator('.cb-splash').waitFor({ state: 'hidden' });
  await page.getByRole('button', { name: 'Add expense' }).waitFor();
  return { page, errors };
}

async function assertPhoneFits(page, width) {
  const bounds = await page.locator('.cb-phone').boundingBox();
  assert.ok(bounds, 'phone is visible');
  assert.ok(bounds.width <= width + 1, 'phone fits viewport');
  assert.ok(Math.abs(bounds.x - (width - bounds.width) / 2) <= 1, 'phone stays centered');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no horizontal overflow');
}

async function addExpense(page, amount, note) {
  await page.getByRole('button', { name: 'Add expense' }).click();
  await page.locator('#cb-expense-amount').fill(String(amount));
  await page.locator('#cb-expense-memo').fill(note);
  await page.locator('#cb-expense-amount').focus();
  await page.getByRole('button', { name: 'STAMP IT IN' }).click();
  await page.locator('.cb-sheet').waitFor({ state: 'hidden' });
}

async function checkPhone(url, viewport) {
  const context = await browser.newContext({ viewport, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  const { page, errors } = await openLedger(context, url);
  try {
    await assertPhoneFits(page, viewport.width);
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await page.evaluate(() => document.fonts.ready);
    const note = 'Unique mobile smoke entry';
    await addExpense(page, 42.15, note);
    await page.locator('.cb-toast-success').waitFor();

    await page.getByRole('button', { name: 'Search', exact: true }).tap();
    await page.getByRole('searchbox', { name: 'Search expenses' }).fill(note);
    const row = page.getByRole('button', { name: /Edit entry.*Unique mobile smoke entry/ });
    await row.waitFor();
    assert.equal(await page.locator('.cb-row-edit').count(), 1);
    await row.tap();
    await page.locator('#cb-expense-amount').fill('43.25');
    await page.getByRole('button', { name: 'SAVE CHANGES' }).tap();
    await page.locator('.cb-sheet').waitFor({ state: 'hidden' });
    await page.getByRole('button', { name: 'Close', exact: true }).tap();
    await page.locator('.cb-search-popup').waitFor({ state: 'hidden' });

    await page.getByRole('button', { name: 'Chart', exact: true }).tap();
    const food = page.locator('.cb-legend-row').filter({ hasText: 'Food' });
    await food.tap();
    assert.equal(await food.getAttribute('aria-pressed'), 'true');
    await food.tap();
    assert.equal(await food.getAttribute('aria-pressed'), 'false');
    await food.tap();
    await page.getByRole('button', { name: 'View entries' }).tap();
    await page.locator('.cb-category-filter').waitFor();
    assert.ok((await page.locator('.cb-row-category').allTextContents()).every((label) => label.includes('Food')));
    await page.getByRole('button', { name: 'Clear category filter' }).tap();

    const swipeRow = page.locator('.cb-row').filter({ hasText: note });
    await swipeRow.scrollIntoViewIfNeeded();
    const bounds = await swipeRow.boundingBox();
    const cdp = await context.newCDPSession(page);
    const x = Math.floor(bounds.x + bounds.width * 0.8);
    const y = Math.floor(bounds.y + bounds.height / 2);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x - 80, y }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.getByRole('dialog', { name: 'Void this entry?' }).waitFor();
    await page.getByRole('button', { name: 'No', exact: true }).tap();
    await cdp.detach();

    await swipeRow.getByRole('button', { name: 'Delete entry' }).click();
    await page.getByRole('button', { name: 'Yes', exact: true }).tap();
    await page.locator('.cb-undo-banner').waitFor();
    assert.equal(await swipeRow.count(), 0);
    await page.getByRole('button', { name: 'Undo', exact: true }).tap();
    await swipeRow.waitFor();
    assert.equal(await page.locator('.cb-undo-banner').count(), 0);

    await page.getByRole('button', { name: 'Add expense' }).tap();
    await page.locator('#cb-expense-amount').fill('10');
    await page.getByRole('button', { name: 'RECURRING PAYMENT' }).tap();
    const start = await page.locator('#cb-expense-date').inputValue();
    await page.locator('#cb-expense-end').fill(start);
    assert.match(await page.locator('.cb-recurrence-preview').textContent(), /Occurrences: 1.*10\.00/);
    await page.locator('#cb-expense-memo').focus();
    // Headless Chromium has no OS keyboard. Shrinking the viewport exercises the
    // Visual Viewport resize and focused-field scroll behavior.
    await page.setViewportSize({ ...viewport, height: 420 });
    await page.waitForFunction(() => {
      const input = document.activeElement;
      if (input?.id !== 'cb-expense-memo') return false;
      const rect = input.getBoundingClientRect();
      return rect.top >= 0 && rect.bottom <= (window.visualViewport?.height || innerHeight) + 1;
    });
    await page.setViewportSize(viewport);
    await page.getByRole('button', { name: 'Close', exact: true }).tap();
    await page.locator('.cb-sheet').waitFor({ state: 'hidden' });

    await page.getByRole('button', { name: 'Settings', exact: true }).tap();
    assert.equal(await page.getByRole('button', { name: 'Export JSON', exact: true }).count(), 0);
    const legacyJson = {
      categories: [{ id: 'food', name: 'Food', color: '#123456', favorite: false }],
      expenses: [{ id: 'old-entry', categoryId: 'food', date: start, amount: 43.25, note }]
    };
    await page.locator('input[aria-label="Import old JSON"]').setInputFiles({
      name: 'coinbook-export.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(legacyJson))
    });
    await page.getByRole('button', { name: 'Ledger', exact: true }).tap();
    await page.getByRole('button', { name: 'Search', exact: true }).tap();
    await page.getByRole('searchbox', { name: 'Search expenses' }).fill(note);
    await page.waitForFunction(() => document.querySelectorAll('.cb-row-edit').length === 2);

    await page.waitForFunction(
      (memo) =>
        new Promise((resolve) => {
          const request = indexedDB.open('coinbook_v1_state', 1);
          request.onerror = () => resolve(false);
          request.onsuccess = () => {
            const db = request.result;
            const tx = db.transaction('snapshots', 'readonly');
            const snapshot = tx.objectStore('snapshots').get('coinbook_v1_state');
            snapshot.onsuccess = () =>
              resolve(snapshot.result?.expenses.filter((entry) => entry.note === memo).length === 2);
            snapshot.onerror = () => resolve(false);
            tx.oncomplete = () => db.close();
            tx.onabort = () => db.close();
          };
        }),
      note
    );
    await page.getByRole('button', { name: 'Settings', exact: true }).tap();
    const downloadBackup = async () => {
      const [download] = await Promise.all([
        page.waitForEvent('download'),
        page.getByRole('button', { name: 'Create backup', exact: true }).click()
      ]);
      return download.path();
    };
    const fullBackupPath = await downloadBackup();
    const fullBackup = JSON.parse(await readFile(fullBackupPath, 'utf8'));
    assert.equal(fullBackup.format, 'coinbook-backup');
    const restoreInput = page.locator('input[aria-label="Restore backup"]');
    await page.locator('#cb-rate-EUR').fill('120.1234');
    await page.locator('#cb-rate-EUR').blur();
    await addExpense(page, 56.78, 'Temporary change after backup');
    const changed = JSON.parse(await readFile(await downloadBackup(), 'utf8'));
    assert.notEqual(changed.state.rates.EUR, fullBackup.state.rates.EUR);
    assert.ok(changed.state.expenses.some((entry) => entry.note === 'Temporary change after backup'));

    await restoreInput.setInputFiles({
      name: 'invalid-backup.json',
      mimeType: 'application/json',
      buffer: Buffer.from('{}')
    });
    await page.getByText('Invalid or unsupported Coin Book backup', { exact: false }).waitFor();
    page.once('dialog', (dialog) => dialog.dismiss());
    await restoreInput.setInputFiles(fullBackupPath);
    assert.deepEqual(JSON.parse(await readFile(await downloadBackup(), 'utf8')).state, changed.state);

    page.once('dialog', (dialog) => dialog.accept());
    await restoreInput.setInputFiles(fullBackupPath);
    await page.getByText('Backup restored', { exact: false }).waitFor();
    assert.deepEqual(JSON.parse(await readFile(await downloadBackup(), 'utf8')).state, fullBackup.state);
    assert.equal(await page.locator('#cb-rate-EUR').inputValue(), String(1 / fullBackup.state.rates.EUR));
    await assertPhoneFits(page, viewport.width);

    const manageCategories = () => page.getByRole('button', { name: 'Manage categories', exact: true }).tap();
    const managerRow = (label) => page.locator('.cb-manager-row').filter({ hasText: label });
    const searchCategory = (label) => page.getByRole('searchbox', { name: 'Search categories' }).fill(label);
    const renamed = 'Groceries smoke';
    await manageCategories();
    await searchCategory('Food');
    await managerRow('Food').tap();
    await page.getByLabel('Category name', { exact: true }).fill(renamed);
    await page.locator('#cb-category-color').fill('#236a57');
    await page.getByRole('button', { name: 'SAVE CHANGES', exact: true }).tap();
    await searchCategory(renamed);
    await managerRow(renamed).tap();
    await page.getByRole('button', { name: 'Archive category', exact: true }).tap();
    await page.getByRole('button', { name: /^Archived \(/ }).tap();
    await managerRow(renamed).waitFor();
    await page.getByRole('button', { name: 'Add expense' }).tap();
    await page.locator('#cb-expense-category').tap();
    await page.locator('.cb-category-search').fill(renamed);
    assert.equal(await page.locator('.cb-category-chip').filter({ hasText: renamed }).count(), 0);
    await page.getByRole('button', { name: 'Close', exact: true }).tap();
    await page.locator('.cb-sheet').waitFor({ state: 'hidden' });

    await page.getByRole('button', { name: 'Ledger', exact: true }).tap();
    await page.getByRole('button', { name: 'Search', exact: true }).tap();
    await page.getByRole('searchbox', { name: 'Search expenses' }).fill(note);
    await page.waitForFunction(() => document.querySelectorAll('.cb-row-edit').length === 2);
    assert.ok((await page.locator('.cb-row-category').allTextContents()).every((label) => label.includes(renamed)));
    await page
      .getByRole('button', { name: /Edit entry.*Unique mobile smoke entry/ })
      .first()
      .tap();
    assert.equal(await page.locator('#cb-expense-category-value').textContent(), renamed);
    await page.getByRole('button', { name: 'SAVE CHANGES' }).tap();
    await page.locator('.cb-sheet').waitFor({ state: 'hidden' });

    await page.getByRole('button', { name: 'Settings', exact: true }).tap();
    const archivedBackupPath = await downloadBackup();
    const archivedBackup = JSON.parse(await readFile(archivedBackupPath, 'utf8'));
    const archivedCategory = archivedBackup.state.categories.find((category) => category.id === 'food');
    assert.equal(archivedCategory.name, renamed);
    assert.equal(archivedCategory.color, '#236a57');
    assert.equal(archivedCategory.archived, true);
    assert.equal(archivedCategory.customName, true);

    // Seed an isolated backup with both years so the comparison verifies
    // positive and negative changes across all twelve month buckets.
    const month = new Date();
    const trendEntries = [];
    for (const year of [month.getFullYear() - 1, month.getFullYear()]) {
      for (let index = 0; index < 12; index += 1) {
        for (const [categoryIndex, categoryId] of ['food', 'other', 'transport'].entries()) {
          trendEntries.push({
            id: 'trend-smoke-' + year + '-' + index + '-' + categoryIndex,
            date: year + '-' + String(index + 1).padStart(2, '0') + '-01',
            amount: 2500 + ((index * 7 + categoryIndex * 3 + year) % 10) * 850,
            categoryId,
            note: 'Trend comparison fixture'
          });
        }
      }
    }
    const trendBackup = {
      ...archivedBackup,
      state: { ...archivedBackup.state, expenses: [...archivedBackup.state.expenses, ...trendEntries] }
    };
    page.once('dialog', (dialog) => dialog.accept());
    await restoreInput.setInputFiles({
      name: 'trend-fixture.coinbook',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(trendBackup))
    });
    await page.getByText('Backup restored', { exact: false }).waitFor();
    await page.locator('.cb-toast').waitFor({ state: 'hidden' });
    const captureTrends = async (name) => {
      if (process.env.COINBOOK_TRENDS_SCREENSHOTS === '1') {
        await page.screenshot({
          path: '/tmp/coinbook-trends-' + viewport.width + '-' + name + '.png',
          animations: 'disabled'
        });
      }
    };
    await page.getByRole('button', { name: 'Chart', exact: true }).tap();
    const trendsLaunch = page.getByRole('button', { name: 'Spending trends', exact: true });
    await trendsLaunch.waitFor();
    assert.ok((await trendsLaunch.boundingBox()).height >= 44);
    await captureTrends('launch');
    await trendsLaunch.tap();
    await page.getByRole('heading', { name: 'Spending trends', exact: true }).waitFor();
    await assertPhoneFits(page, viewport.width);
    assert.equal(await page.locator('.cb-trends-bar-row').count(), 6);
    assert.equal(
      await page.getByRole('button', { name: 'Month-on-month', exact: true }).getAttribute('aria-pressed'),
      'true'
    );
    assert.ok(await page.locator('.cb-content').evaluate((node) => node.scrollWidth <= node.clientWidth + 1));
    await captureTrends('monthly');
    const trendCategory = page.getByRole('button', { name: /^Category:/ });
    await trendCategory.tap();
    const filterDialog = page.getByRole('dialog', { name: 'Category', exact: true });
    await filterDialog.waitFor();
    assert.equal(
      await filterDialog.getByRole('button', { name: 'All categories' }).getAttribute('aria-pressed'),
      'true'
    );
    await captureTrends('picker');
    const filterSearch = filterDialog.getByRole('searchbox', { name: 'Search categories' });
    await filterSearch.fill(renamed);
    await page.setViewportSize({ ...viewport, height: 420 });
    await page.waitForFunction(() => {
      const input = document.activeElement;
      if (input?.getAttribute('aria-label') !== 'Search categories') return false;
      const rect = input.getBoundingClientRect();
      return rect.top >= 0 && rect.bottom <= (window.visualViewport?.height || innerHeight) + 1;
    });
    await page.setViewportSize(viewport);
    await filterDialog.getByRole('button', { name: new RegExp(renamed) }).tap();
    await filterDialog.waitFor({ state: 'hidden' });
    assert.match(await trendCategory.getAttribute('aria-label'), new RegExp(renamed));
    const monthHeading = page.locator('.cb-trends-month');
    const selectedMonth = await monthHeading.textContent();
    const key = (date) => date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0');
    const total = (prefix, categoryId = 'food') =>
      trendBackup.state.expenses
        .filter((entry) => (!categoryId || entry.categoryId === categoryId) && entry.date.startsWith(prefix))
        .reduce((sum, entry) => sum + Math.round(entry.amount * 100), 0) / 100;
    const display = (value) =>
      'RSD ' + value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const trendSummary = page.locator('.cb-trends-totals strong');
    assert.equal(await trendSummary.nth(1).textContent(), display(total(key(month))));
    assert.equal(await page.locator('.cb-trends-category-row h3').textContent(), renamed);
    await page.getByRole('button', { name: 'Previous month', exact: true }).tap();
    await page.waitForFunction(
      (label) => document.querySelector('.cb-trends-month').textContent !== label,
      selectedMonth
    );
    assert.equal(
      await trendSummary.nth(1).textContent(),
      display(total(key(new Date(month.getFullYear(), month.getMonth() - 1, 1))))
    );
    await page.getByRole('button', { name: 'Current month', exact: true }).tap();
    assert.equal(await monthHeading.textContent(), selectedMonth);
    await page.locator('.cb-trends-bar-row').nth(4).tap();
    assert.equal(
      await trendSummary.nth(1).textContent(),
      display(total(key(new Date(month.getFullYear(), month.getMonth() - 1, 1))))
    );
    await page.getByRole('button', { name: 'Current month', exact: true }).tap();
    await page.getByRole('button', { name: 'Next month', exact: true }).tap();
    assert.equal(
      await trendSummary.nth(1).textContent(),
      display(total(key(new Date(month.getFullYear(), month.getMonth() + 1, 1))))
    );
    await page.getByRole('button', { name: 'Current month', exact: true }).tap();
    await page.getByRole('button', { name: 'Year-on-year', exact: true }).tap();
    assert.equal(await monthHeading.textContent(), String(month.getFullYear()));
    assert.equal(await page.locator('.cb-trends-year-group').count(), 12);
    assert.equal(await trendSummary.nth(0).textContent(), display(total(String(month.getFullYear() - 1))));
    assert.equal(await trendSummary.nth(1).textContent(), display(total(String(month.getFullYear()))));
    await page.getByRole('button', { name: 'Previous year', exact: true }).tap();
    assert.equal(await trendSummary.nth(1).textContent(), display(total(String(month.getFullYear() - 1))));
    await page.getByRole('button', { name: 'Current year', exact: true }).tap();
    await page.getByRole('button', { name: 'Next year', exact: true }).tap();
    assert.equal(await trendSummary.nth(1).textContent(), display(total(String(month.getFullYear() + 1))));
    await page.getByRole('button', { name: 'Current year', exact: true }).tap();
    await trendCategory.tap();
    await filterDialog.getByRole('button', { name: 'All categories' }).tap();
    assert.equal(await trendSummary.nth(1).textContent(), display(total(String(month.getFullYear()), null)));
    assert.ok(await page.locator('.cb-content').evaluate((node) => node.scrollWidth <= node.clientWidth + 1));
    await captureTrends('yearly');
    await page.getByText('Monthly totals', { exact: true }).tap();
    const monthTable = page.locator('.cb-trends-month-details table');
    assert.equal(await monthTable.locator('tbody tr').count(), 12);
    await page.getByText('Monthly totals', { exact: true }).tap();
    await page.locator('.cb-trends-comparison').scrollIntoViewIfNeeded();
    await captureTrends('comparison');
    await page.getByRole('button', { name: '‹ Chart', exact: true }).tap();
    await trendsLaunch.waitFor();
    await page.getByRole('button', { name: 'Settings', exact: true }).tap();
    page.once('dialog', (dialog) => dialog.accept());
    await restoreInput.setInputFiles(archivedBackupPath);
    await page.getByText('Backup restored', { exact: false }).waitFor();
    await manageCategories();
    await page.getByRole('button', { name: /^Archived \(/ }).tap();
    await managerRow(renamed).tap();
    await page.getByRole('button', { name: 'Unarchive category', exact: true }).tap();
    await page.getByRole('button', { name: /^Active \(/ }).tap();
    await managerRow(renamed).waitFor();
    await page.getByRole('button', { name: '‹ Settings', exact: true }).tap();
    page.once('dialog', (dialog) => dialog.accept());
    await restoreInput.setInputFiles(archivedBackupPath);
    await page.getByText('Backup restored', { exact: false }).waitFor();
    await manageCategories();
    await page.getByRole('button', { name: /^Archived \(/ }).tap();
    await managerRow(renamed).tap();
    await page.getByLabel('Merge into').selectOption('other');
    page.once('dialog', (dialog) => dialog.accept());
    await page.getByRole('button', { name: 'Merge category', exact: true }).tap();
    await page.getByRole('button', { name: '‹ Settings', exact: true }).tap();
    const mergedBackup = JSON.parse(await readFile(await downloadBackup(), 'utf8'));
    assert.ok(!mergedBackup.state.categories.some((category) => category.id === 'food'));
    assert.equal(mergedBackup.state.expenses.length, archivedBackup.state.expenses.length);
    assert.ok(
      mergedBackup.state.expenses.filter((entry) => entry.note === note).every((entry) => entry.categoryId === 'other')
    );
    assert.ok(!mergedBackup.state.expenses.some((entry) => entry.categoryId === 'food'));
    await assertPhoneFits(page, viewport.width);

    await context.setOffline(true);
    await page.reload();
    await page.locator('.cb-splash').waitFor({ state: 'hidden' });
    await assertPhoneFits(page, viewport.width);
    await page.getByRole('button', { name: 'Search', exact: true }).tap();
    await page.getByRole('searchbox', { name: 'Search expenses' }).fill(note);
    await page.waitForFunction(() => document.querySelectorAll('.cb-row-edit').length === 2);
    assert.ok((await page.locator('.cb-row-category').allTextContents()).every((label) => label.includes('Other')));
    assert.ok(
      await page.evaluate(async () => {
        await document.fonts.ready;
        const courier = await document.fonts.load('12px "Courier Prime"');
        const elite = await document.fonts.load('12px "Special Elite"');
        return (
          courier.length > 0 && elite.length > 0 && [...courier, ...elite].every((face) => face.status === 'loaded')
        );
      })
    );
    assert.deepEqual(errors, []);
    console.log(
      `✓ ${viewport.width}×${viewport.height}: search/edit, chart drill-down, swipe, recurrence preview, viewport resize, JSON import, full backup restore, category management, spending trends and offline reload`
    );
  } finally {
    await context.close();
  }
}

async function checkSaveFailure(url) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await context.addInitScript(() => {
    window.coinbookFailSave = true;
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args) {
      if (window.coinbookFailSave) throw new DOMException('Simulated write failure', 'QuotaExceededError');
      return put.apply(this, args);
    };
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (...args) {
      if (window.coinbookFailSave) throw new DOMException('Simulated write failure', 'QuotaExceededError');
      return setItem.apply(this, args);
    };
  });
  const { page, errors } = await openLedger(context, url);
  try {
    await addExpense(page, 12, 'Retry smoke entry');
    await page.locator('.cb-save-warning').waitFor();
    await page.locator('.cb-toast-error').waitFor({ state: 'hidden' });
    assert.ok(await page.locator('.cb-save-warning').isVisible());
    await page.evaluate(() => {
      window.coinbookFailSave = false;
    });
    await page.getByRole('button', { name: 'Retry save' }).tap();
    await page.locator('.cb-save-warning').waitFor({ state: 'hidden' });
    await page.reload();
    await page.locator('.cb-splash').waitFor({ state: 'hidden' });
    await page.getByRole('button', { name: /Edit entry.*Retry smoke entry/ }).waitFor();
    assert.deepEqual(errors, []);
    console.log('✓ Save failure remains visible and Retry persists the ledger');
  } finally {
    await context.close();
  }
}

try {
  await build({ build: { outDir: root, emptyOutDir: true } });
  server = await preview({ build: { outDir: root }, preview: { host: '127.0.0.1', port: 0 } });
  const address = server.httpServer.address();
  const url = `http://127.0.0.1:${address.port}/`;
  browser = await chromium.launch();
  await checkPhone(url, { width: 390, height: 844 });
  await checkPhone(url, { width: 320, height: 640 });
  await checkSaveFailure(url);
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const { page } = await openLedger(context, url);
  await assertPhoneFits(page, 1280);
  assert.ok((await page.locator('.cb-phone').boundingBox()).width <= 500);
  await context.close();
  console.log('✓ Desktop browser retains centered portrait phone shell');
} finally {
  await browser?.close();
  await new Promise((resolve) => (server ? server.httpServer.close(resolve) : resolve()));
  await rm(root, { recursive: true, force: true });
}
