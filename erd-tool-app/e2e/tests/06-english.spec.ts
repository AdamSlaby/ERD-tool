import type { Page } from '@playwright/test';

import { test, expect, addTable, canvas, clickColumn, clickMenuItem, moveTable, openTableMenu } from './helpers';

// The English build, served from /en/. The other specs test the Polish build in depth; this one checks that the
// English build works and that every part of the interface is translated.

async function openEnglish(page: Page): Promise<void> {
	await page.goto('en/');
	await expect(page.getByRole('heading', { name: 'ERD designer' })).toBeVisible();
}

test('the language link switches between Polish and English', async ({ page, errors }) => {
	await expect(page.locator('html')).toHaveAttribute('lang', 'pl');
	await page.getByRole('link', { name: 'English' }).click();
	await expect(page).toHaveURL(/\/en\/$/);
	await expect(page.locator('html')).toHaveAttribute('lang', 'en');
	await expect(page.getByText('File', { exact: true })).toBeVisible();

	await page.getByRole('link', { name: 'Polski' }).click();
	await expect(page).toHaveURL(/:\d+\/$/);
	await expect(page.getByText('Plik', { exact: true })).toBeVisible();
	expect(errors).toEqual([]);
});

test('the English build shows the interface in English', async ({ page, errors, dialogs }) => {
	await openEnglish(page);
	await expect(page.getByText('Tables', { exact: true })).toBeVisible();
	await expect(page.getByText('Relations', { exact: true })).toBeVisible();

	// The helpers open the sidebar groups by their Polish headings; open this one by its English heading.
	await page.getByText('Tables', { exact: true }).click();
	await expect(page.getByTestId('add-table')).toBeVisible();
	await addTable(page);
	await expect(canvas(page).getByText('ColumnId: type INT', { exact: true })).toBeVisible();

	await openTableMenu(page, 'Entity');
	await clickMenuItem(page, 'Add column');
	await expect(canvas(page).getByText('ColumnName: type VARCHAR(255)', { exact: true })).toBeVisible();

	await clickColumn(page, 'Entity', 'ColumnName: type VARCHAR(255)');
	await expect(page.getByRole('heading', { name: 'Table Entity' })).toBeVisible();
	await page.getByLabel('Column name').fill('select');
	await page.getByRole('button', { name: 'Save' }).click();
	await expect(page.getByText('This is a reserved word. Choose another name', { exact: true })).toBeVisible();

	await page.getByText('File', { exact: true }).click();
	await page.getByText('Generate SQL', { exact: true }).click();
	await expect(page.getByRole('dialog').getByRole('heading', { name: 'SQL code' })).toBeVisible();
	await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
	await expect(page.getByRole('dialog')).toBeHidden();

	await moveTable(page, 'Entity', { dx: 450, dy: 0 });
	await addTable(page);
	await page.getByText('File', { exact: true }).click();
	await page.getByText('Generate SQL', { exact: true }).click();
	await expect.poll(() => dialogs.length).toBe(1);
	expect(dialogs[0]).toBe('alert: Table names must be unique, and so must the column names within a table');
	expect(errors).toEqual(['console.error: Table names must be unique, and so must the column names within a table']);
});
