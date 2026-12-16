import { test, expect, addTable, boundingBoxOf, canvas, clickColumn } from './helpers';

test('page loads with header, canvas and no errors', async ({ page, errors }) => {
	await expect(page).toHaveTitle('Erd designer');
	await expect(page.getByRole('heading', { name: 'ERD designer' })).toBeVisible();
	await expect(page.getByText('Plik', { exact: true })).toBeVisible();
	await expect(page.getByText('Encje', { exact: true })).toBeVisible();
	await expect(page.getByText('Relacje', { exact: true })).toBeVisible();

	const canvas = page.getByTestId('canvas');

	await expect(canvas).toBeVisible();
	await expect(canvas.locator('svg')).toHaveCount(1);

	// Give late errors (lazily loaded mxgraph resources) a moment to surface.
	await page.waitForLoadState('networkidle');
	expect(errors).toEqual([]);
});

/** How far the bottom of the canvas is from the bottom of the window, in pixels (negative: above it). */
async function canvasBottomOffset(page: import('@playwright/test').Page): Promise<number> {
	const box = await boundingBoxOf(canvas(page));
	const windowHeight = await page.evaluate(() => window.innerHeight);

	return box.y + box.height - windowHeight;
}

test('the canvas reaches the bottom of the window, also with the side form open', async ({ page }) => {
	expect(Math.abs(await canvasBottomOffset(page))).toBeLessThanOrEqual(1);

	await page.setViewportSize({ width: 1600, height: 1400 });
	await expect.poll(async () => Math.abs(await canvasBottomOffset(page))).toBeLessThanOrEqual(1);

	await addTable(page);
	await clickColumn(page, 'Entity', 'ColumnId: typ INT');
	await expect(page.getByRole('heading', { name: 'Tabela Entity' })).toBeVisible();
	expect(Math.abs(await canvasBottomOffset(page))).toBeLessThanOrEqual(1);
});

test('in a short window the canvas keeps its minimum height of 55rem and the page scrolls', async ({ page }) => {
	await page.setViewportSize({ width: 1600, height: 600 });

	const box = await boundingBoxOf(canvas(page));

	expect(box.height).toBeGreaterThanOrEqual(55 * 16);
});

/** Whether the element that holds this text is drawn underlined. */
async function isUnderlined(page: import('@playwright/test').Page, text: string): Promise<boolean> {
	return page
		.getByText(text, { exact: true })
		.evaluate((element) => getComputedStyle(element).textDecorationLine.includes('underline'));
}

test('the menu, the language link and the sidebar headings are underlined only on hover, as in Bootstrap 4', async ({
	page,
}) => {
	for (const text of ['Plik', 'English', 'Encje', 'Relacje']) {
		expect(await isUnderlined(page, text), text).toBe(false);
	}

	await page.getByText('English', { exact: true }).hover();
	await expect.poll(() => isUnderlined(page, 'English')).toBe(true);
	await page.getByText('Encje', { exact: true }).hover();
	await expect.poll(() => isUnderlined(page, 'Encje')).toBe(true);
	// "Plik" opens a menu; it is not a link to anywhere, so it is not underlined on hover either.
	await page.getByText('Plik', { exact: true }).hover();
	await expect.poll(() => isUnderlined(page, 'Plik')).toBe(false);
});
