import * as path from 'path';

import type { PageScreenshotOptions } from '@playwright/test';

import {
	test,
	expect,
	canvas,
	addTable,
	addTwoTables,
	chooseRelationType,
	clickColumn,
	clickMenuItem,
	connectTables,
	openTableMenu,
	waitForSqlModal,
} from './helpers';

/**
 * Full-page screenshots for comparing the app by eye (not pixel assertions).
 * Skipped unless E2E_SCREENSHOT_DIR is set, so a normal run never overwrites them:
 *   pnpm e2e:screenshots   (writes the reference set, e2e/reference-screenshots, from the Angular 11 app)
 *   E2E_SCREENSHOT_DIR=new-screenshots pnpm exec playwright test -c e2e/playwright.config.ts screenshots
 */
const dir = process.env.E2E_SCREENSHOT_DIR;

test.skip(!dir, 'Set E2E_SCREENSHOT_DIR to capture screenshots');

const shot = (name: string): PageScreenshotOptions => ({
	path: path.resolve(__dirname, '..', dir ?? '', `${name}.png`),
	fullPage: true,
	animations: 'disabled' as const,
});

test('empty canvas', async ({ page }) => {
	await page.waitForLoadState('networkidle');
	await page.screenshot(shot('01-empty-canvas'));
});

test('one table with the side form open', async ({ page }) => {
	await addTable(page);
	await clickColumn(page, 'Entity', 'ColumnId: typ INT');
	await expect(page.getByRole('heading', { name: 'Tabela Entity' })).toBeVisible();
	await page.mouse.move(0, 0);
	await page.screenshot(shot('02-table-with-side-form'));
});

test('SQL modal', async ({ page }) => {
	await addTable(page);
	await page.getByText('Plik', { exact: true }).click();
	await page.getByText('Generuj sql', { exact: true }).click();

	await waitForSqlModal(page);
	await page.screenshot(shot('03-sql-modal'));
});

test('relations with accordion open', async ({ page }) => {
	await addTwoTables(page, 'Author', 'Book');
	await chooseRelationType(page, 'one-to-many');
	await connectTables(page, 'Book', 'Author');
	await expect(canvas(page).getByText('ColumnId_FK: typ INT', { exact: true })).toBeVisible();
	await page.mouse.move(0, 0);
	await page.screenshot(shot('04-one-to-many-relation'));
});

test('inheritance and context menu', async ({ page }) => {
	await addTwoTables(page, 'Person', 'Employee');
	await chooseRelationType(page, 'inheritance');
	await connectTables(page, 'Employee', 'Person');
	await openTableMenu(page, 'Person');
	await expect(page.getByRole('cell', { name: 'Ustaw abstrakcję', exact: true })).toBeVisible();
	await page.screenshot(shot('05-inheritance-with-table-menu'));
	await clickMenuItem(page, 'Dodaj kolumnę');
});
