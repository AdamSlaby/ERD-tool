import * as path from 'path';

import type { Page, PageScreenshotOptions } from '@playwright/test';

import {
	test,
	expect,
	addTwoTables,
	canvas,
	clickCanvasAt,
	chooseRelationType,
	clickColumn,
	clickMenuItem,
	columnPoint,
	connectTables,
	editLabel,
	emptyCanvasPoint,
	openColumnMenu,
	openTableMenu,
	pointAt,
	requestSql,
	waitForSqlModal,
} from './helpers';

/**
 * The screenshots in the README, of the app as it is now. Skipped unless README_SCREENSHOT_DIR is set (a path
 * relative to e2e/):
 *   pnpm readme:screenshots
 */
const dir = process.env['README_SCREENSHOT_DIR'];

test.skip(!dir, 'Set README_SCREENSHOT_DIR to capture the README screenshots');

const shot = (name: string): PageScreenshotOptions => ({
	path: path.resolve(__dirname, '..', dir ?? '', `${name}.png`),
	fullPage: true,
	animations: 'disabled' as const,
});

/** Book refers to Author (one to many), and Author has a unique column Email. */
async function booksAndAuthors(page: Page): Promise<void> {
	await addTwoTables(page, 'Author', 'Book');
	await openTableMenu(page, 'Author');
	await clickMenuItem(page, 'Dodaj kolumnę');
	await editLabel(page, await columnPoint(page, 'Author', 'ColumnName: typ VARCHAR(255)'), 'Email');
	await openColumnMenu(page, 'Author', 'Email: typ VARCHAR(255)');
	await clickMenuItem(page, 'Unique');
	await chooseRelationType(page, 'one-to-many');
	await connectTables(page, 'Book', 'Author');
	await expect(canvas(page).getByText('ColumnId_FK: typ INT', { exact: true })).toBeVisible();
	// The new relation is selected; a click on empty canvas clears the selection.
	await clickCanvasAt(page, await emptyCanvasPoint(page));
	await movePointerAway(page);
}

/**
 * Moves the pointer off the canvas without leaving mxgraph's hover tooltip (a div in <body>) behind. The tooltip
 * shows 500ms after the pointer stops on a cell, even if the pointer has left since, so rest on empty canvas for
 * longer than that first: mxgraph hides the tooltip there.
 */
async function movePointerAway(page: Page): Promise<void> {
	await pointAt(page, await emptyCanvasPoint(page));
	await page.waitForTimeout(1000);
	await page.mouse.move(0, 0);
	await expect(page.locator('div.mxTooltip')).toBeHidden();
}

test('diagram', async ({ page }) => {
	await booksAndAuthors(page);
	await page.screenshot(shot('diagram'));
});

test('side form', async ({ page }) => {
	await booksAndAuthors(page);
	await clickColumn(page, 'Author', 'Email: typ VARCHAR(255)');
	await expect(page.getByRole('heading', { name: 'Tabela Author' })).toBeVisible();
	await movePointerAway(page);
	await page.screenshot(shot('side-form'));
});

test('generated SQL', async ({ page }) => {
	await booksAndAuthors(page);
	await requestSql(page);
	await waitForSqlModal(page);
	await page.screenshot(shot('generated-sql'));
});
