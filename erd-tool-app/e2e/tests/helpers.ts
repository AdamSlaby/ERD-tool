import { test as base, expect, type Locator, type Page } from '@playwright/test';

/**
 * Shared helpers for driving the ERD designer.
 *
 * Locator rules: only roles, labels, visible text, element ids and data-testid. Never
 * Bootstrap / ngx-bootstrap class names: they change between versions of those libraries.
 *
 * Facts about the mxgraph canvas that the helpers rely on:
 * - A table is a 200px wide swimlane with a 30px title bar; each column row is 30px high.
 *   New tables are always created at the top-left corner of the canvas.
 * - The connection hotspot of a table is the middle of its title bar: +-30px horizontally
 *   and +-4.5px vertically around the title centre. Pressing the mouse there starts drawing a
 *   relation; pressing anywhere else on the title bar starts moving the table.
 * - mxgraph computes event coordinates from the container's border box, but draws inside
 *   its padding (Bootstrap column padding, 12px). The hit area is therefore shifted left of
 *   the drawing by the padding. Aiming 10px left of the visible title centre stays inside the
 *   hotspot for any padding from 0 to 40px.
 */

interface Fixtures {
	dialogs: string[];
	errors: string[];
}

export const test = base.extend<Fixtures>({
	// Every alert() is recorded and accepted. alert() blocks the click that raised it,
	// so it has to be handled by a listener, not awaited after the click.
	dialogs: [
		async ({ page }, use): Promise<void> => {
			const dialogs: string[] = [];

			page.on('dialog', async (dialog) => {
				dialogs.push(`${dialog.type()}: ${dialog.message()}`);
				await dialog.accept();
			});
			await use(dialogs);
		},
		{ auto: true },
	],
	// Every test starts on a freshly loaded app, and can read the console errors and uncaught
	// exceptions collected so far.
	errors: [
		// Naming `dialogs` makes Playwright set it up first, so its alert handler is in place
		// before the page loads. Its value is not needed here.
		async ({ page, dialogs: _dialogs }, use): Promise<void> => {
			const errors: string[] = [];

			page.on('console', (msg) => {
				if (msg.type() === 'error') {
					errors.push(`console.error: ${msg.text()}`);
				}
			});
			page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
			await page.goto('/');
			await expect(page.getByRole('heading', { name: 'ERD designer' })).toBeVisible();
			await use(errors);
		},
		{ auto: true },
	],
});

export { expect };

interface Point {
	x: number;
	y: number;
}

/** An element's bounding box; fails the test if the element is not visible. */
export async function boundingBoxOf(
	locator: Locator,
): Promise<{ x: number; y: number; width: number; height: number }> {
	const box = await locator.boundingBox();

	if (box === null) {
		throw new Error(`No bounding box: ${locator.toString()} is not visible`);
	}

	return box;
}

/**
 * Waits until Angular has rendered what the last action changed. Without zone.js, Angular renders
 * in a race between a timeout and the next animation frame, so two frames later it has run.
 */
export async function afterNextRender(page: Page): Promise<void> {
	await page.evaluate(
		() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
	);
}

/** The mxgraph canvas. Table and column labels are looked up inside it only. */
export const canvas = (page: Page): Locator => page.getByTestId('canvas');

/**
 * Moves the pointer to a point on the canvas and makes sure the canvas is what is under it.
 * mxgraph shows a hover tooltip (a div in <body>) when the pointer rests on a cell, placed
 * just below the pointer. It can cover the next point the test wants to press, so a press
 * would hit the tooltip instead of the cell. mxgraph hides the tooltip when the pointer
 * leaves the canvas, so leave and come back until the point is clear.
 */
export async function pointAt(page: Page, point: Point): Promise<void> {
	for (let attempt = 0; attempt < 5; attempt++) {
		await page.mouse.move(point.x, point.y, { steps: 3 });

		const clear = await page.evaluate(
			({ x, y }) => !!document.elementFromPoint(x, y)?.closest('[data-testid="canvas"]'),
			point,
		);

		if (clear) {
			return;
		}

		await page.mouse.move(1, 1, { steps: 2 });
	}

	throw new Error(`Something outside the canvas covers (${point.x}, ${point.y})`);
}

/** Clicks a point on the canvas (see pointAt). */
export async function clickCanvasAt(page: Page, point: Point, options?: { button?: 'left' | 'right' }): Promise<void> {
	await pointAt(page, point);
	await page.mouse.click(point.x, point.y, options);
}

/** Centre of a table's title text on the page. */
export async function titleCentre(page: Page, tableName: string): Promise<Point> {
	const title = canvas(page).getByText(tableName, { exact: true });

	await expect(title).toHaveCount(1);

	const box = await title.boundingBox();

	if (!box) {
		throw new Error(`Table "${tableName}" is not visible`);
	}

	return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** Point on a table's title bar that grabs the table without starting a relation. */
export async function grabPoint(page: Page, tableName: string): Promise<Point> {
	const title = await titleCentre(page, tableName);

	return { x: title.x + 70, y: title.y };
}

/** Point on a table's title bar inside the connection hotspot. */
export async function connectPoint(page: Page, tableName: string): Promise<Point> {
	const title = await titleCentre(page, tableName);

	return { x: title.x - 10, y: title.y };
}

async function drag(page: Page, start: Point, end: Point): Promise<void> {
	// Approach the start point first so mxgraph sees a hover there before the press.
	await page.mouse.move(start.x - 5, start.y, { steps: 2 });
	await pointAt(page, start);
	await page.mouse.down();
	await page.mouse.move(start.x + 8, start.y + 8, { steps: 4 });
	await page.mouse.move(end.x, end.y, { steps: 20 });
	await page.mouse.up();
}

/**
 * Waits until nothing on the page is animating and the element has stopped moving.
 * The sidebar accordion animates open; under load Playwright can see a button as "stable"
 * during a stalled frame, press it, and the panel then moves before the release, so the
 * press and the release land on different elements and no click happens.
 */
async function waitUntilStill(page: Page, testId: string): Promise<void> {
	const target = page.getByTestId(testId);
	let last = '';

	await expect
		.poll(
			async () => {
				const running = await page.evaluate(
					() => document.getAnimations().filter((animation) => animation.playState === 'running').length,
				);
				const box = JSON.stringify(await target.boundingBox());
				const still = running === 0 && box !== 'null' && box === last;

				last = box;

				return still;
			},
			{ intervals: [100] },
		)
		.toBe(true);
}

async function openAccordionGroup(
	page: Page,
	{ heading, contentTestId, clickTestId }: { heading: string; contentTestId: string; clickTestId: string },
): Promise<void> {
	const content = page.getByTestId(contentTestId);

	if (!(await content.isVisible())) {
		await page.getByText(heading, { exact: true }).click();
	}

	await expect(content).toBeVisible();
	await waitUntilStill(page, clickTestId);
}

/** Adds a table "Entity" at the top-left corner of the canvas. */
export async function addTable(page: Page): Promise<void> {
	await openAccordionGroup(page, {
		heading: 'Encje',
		contentTestId: 'add-table',
		clickTestId: 'add-table',
	});
	await page.getByTestId('add-table').click();
}

/** Moves a table by (dx, dy) by dragging its title bar. */
export async function moveTable(page: Page, tableName: string, { dx, dy }: { dx: number; dy: number }): Promise<void> {
	const before = await titleCentre(page, tableName);
	const from = await grabPoint(page, tableName);

	await drag(page, from, { x: from.x + dx, y: from.y + dy });
	await expect
		.poll(async () => {
			const after = await titleCentre(page, tableName);

			return Math.abs(after.x - before.x - dx) < 15 && Math.abs(after.y - before.y - dy) < 15;
		})
		.toBe(true);
}

/** A point on empty canvas, near the bottom-left corner. Tests keep tables away from it. */
export async function emptyCanvasPoint(page: Page): Promise<Point> {
	const box = await canvas(page).boundingBox();

	if (!box) {
		throw new Error('Canvas is not visible');
	}

	return { x: box.x + 40, y: box.y + box.height - 40 };
}

/** Edits a label in place on the canvas: double-click it, replace the text, and click empty canvas to finish. */
export async function editLabel(page: Page, point: Point, text: string): Promise<void> {
	await pointAt(page, point);
	await page.mouse.dblclick(point.x, point.y);
	await page.keyboard.press('Control+A');

	if (text === '') {
		await page.keyboard.press('Delete');
	} else {
		await page.keyboard.type(text);
	}

	await clickCanvasAt(page, await emptyCanvasPoint(page));
}

/** Renames a table by editing its label in place on the canvas. */
export async function renameTable(page: Page, oldName: string, newName: string): Promise<void> {
	const title = await titleCentre(page, oldName);

	await editLabel(page, { x: title.x + 40, y: title.y }, newName);
	await expect(canvas(page).getByText(newName, { exact: true })).toBeVisible();
}

export type RelationType = 'one-to-one' | 'one-to-many' | 'many-to-many' | 'inheritance';

export async function chooseRelationType(page: Page, type: RelationType): Promise<void> {
	await openAccordionGroup(page, {
		heading: 'Relacje',
		contentTestId: 'relation-one-to-one',
		clickTestId: `relation-${type}`,
	});
	await page.getByTestId(`relation-${type}`).click();
}

/** Chooses a relation type from the keyboard: focus its button, then press `key`. */
export async function chooseRelationTypeWithKey(page: Page, type: RelationType, key: 'Space' | 'Enter'): Promise<void> {
	await openAccordionGroup(page, {
		heading: 'Relacje',
		contentTestId: 'relation-one-to-one',
		clickTestId: `relation-${type}`,
	});
	await page.getByTestId(`relation-${type}`).focus();
	await page.keyboard.press(key);
}

/** Draws a relation by dragging from the source table's title to the target table's title. */
export async function connectTables(page: Page, source: string, target: string): Promise<void> {
	const start = await connectPoint(page, source);
	const end = await titleCentre(page, target);

	await drag(page, start, end);
}

/**
 * Adds two tables side by side and names them. The second name ends up on the left,
 * at the top-left corner of the canvas; the first one 450px to its right.
 */
export async function addTwoTables(page: Page, right: string, left: string): Promise<void> {
	await addTable(page);
	await renameTable(page, 'Entity', right);
	await moveTable(page, right, { dx: 450, dy: 0 });
	await addTable(page);
	await renameTable(page, 'Entity', left);
}

/**
 * Point at the centre of a column label. Several tables may have columns with the same
 * label, so the label is picked by its position below the given table's title.
 */
export async function columnPoint(page: Page, tableName: string, label: string): Promise<Point> {
	const title = await titleCentre(page, tableName);
	const labels = canvas(page).getByText(label, { exact: true });
	const count = await labels.count();

	for (let i = 0; i < count; i++) {
		const box = await labels.nth(i).boundingBox();

		if (!box) {
			continue;
		}

		const x = box.x + box.width / 2;
		const y = box.y + box.height / 2;

		// Labels are left-aligned in a 200px wide table, so their centre is within 100px of the title centre.
		if (Math.abs(x - title.x) < 100 && y > title.y && y < title.y + 600) {
			return { x, y };
		}
	}

	throw new Error(`Column "${label}" not found in table "${tableName}"`);
}

export async function clickColumn(page: Page, tableName: string, label: string): Promise<void> {
	await clickCanvasAt(page, await columnPoint(page, tableName, label));
}

/** Right-clicks a table's title bar (away from the relation hotspot). */
export async function openTableMenu(page: Page, tableName: string): Promise<void> {
	await clickCanvasAt(page, await grabPoint(page, tableName), { button: 'right' });
}

export async function openColumnMenu(page: Page, tableName: string, label: string): Promise<void> {
	await clickCanvasAt(page, await columnPoint(page, tableName, label), { button: 'right' });
}

/** Clicks an item of the open mxgraph context menu. */
export async function clickMenuItem(page: Page, item: string): Promise<void> {
	// Menu items are table cells of the mxgraph popup, which keeps them apart from
	// form labels with the same text (for example "Unique").
	const cell = page.getByRole('cell', { name: item, exact: true });

	await cell.click();
	await expect(cell).toBeHidden();
}

/**
 * Closes the open mxgraph context menu without choosing an item. mxgraph has no Escape
 * handling here; a press on the canvas closes the menu, as it does for a user.
 */
export async function closeMenu(page: Page, anyItem: string): Promise<void> {
	await clickCanvasAt(page, await emptyCanvasPoint(page));
	await expect(page.getByRole('cell', { name: anyItem, exact: true })).toBeHidden();
}

/** Returns the visible texts of the open mxgraph context menu, in order. */
export async function menuItems(page: Page, first: string): Promise<string[]> {
	// Items are table rows of the popup; read the rows of the table that holds `first`.
	const cell = page.getByRole('cell', { name: first, exact: true });

	await expect(cell).toBeVisible();

	const rows = page.getByRole('table').filter({ has: cell }).getByRole('row');

	return (await rows.allInnerTexts()).map((text) => text.trim()).filter((text) => text.length > 0);
}

/** Waits until the SQL modal is open and still: ngx-bootstrap fades and slides it in after inserting it. */
export async function waitForSqlModal(page: Page): Promise<void> {
	const textarea = page.getByRole('dialog').getByRole('textbox');
	let lastY = -1;

	await expect(textarea).toBeVisible();
	await expect
		.poll(
			async () => {
				const y = (await textarea.boundingBox())?.y ?? -1;
				const settled = y === lastY;

				lastY = y;

				return settled;
			},
			{ intervals: [250] },
		)
		.toBe(true);
}

/**
 * The marks mxgraph draws around selected cells: dashed outlines and handles, all in its selection colour
 * (mxConstants.VERTEX_SELECTION_COLOR, EDGE_SELECTION_COLOR and HANDLE_FILLCOLOR). None means nothing is selected.
 */
export function selectionMarks(page: Page): Locator {
	// Matched in any letter case: the constants say #00FF00, the DOM has #00ff00.
	return canvas(page).locator('[stroke="#00ff00" i], [fill="#00ff00" i]');
}

/** Clicks "Plik" -> "Generuj sql" without waiting for the modal: for diagrams the app refuses with an alert. */
export async function requestSql(page: Page): Promise<void> {
	await page.getByText('Plik', { exact: true }).click();
	await page.getByText('Generuj sql', { exact: true }).click();
}

/** Opens "Plik" -> "Generuj sql", returns the text area content and closes the modal. */
export async function generateSql(page: Page): Promise<string> {
	await page.getByText('Plik', { exact: true }).click();
	await page.getByText('Generuj sql', { exact: true }).click();

	const dialog = page.getByRole('dialog');

	await expect(dialog.getByRole('heading', { name: 'Kod sql' })).toBeVisible();

	const textbox = dialog.getByRole('textbox');

	// The heading is static and shows before Angular renders the text area's value.
	await afterNextRender(page);

	const sql = await textbox.inputValue();

	await dialog.getByRole('button', { name: 'Close' }).click();
	await expect(dialog).toBeHidden();

	return sql;
}

/**
 * All labels on the canvas (tables and columns), one per line, whitespace collapsed.
 * Icons are images, so they only show up as the spacing that is collapsed here.
 */
export async function canvasText(page: Page): Promise<string> {
	const text = await canvas(page).innerText();

	return text
		.split('\n')
		.map((line) => line.replace(/\s+/g, ' ').trim())
		.filter((line) => line.length > 0)
		.join('\n');
}

/**
 * A point on a relation drawn from a table on the left to a table on the right.
 * mxgraph's EntityRelation edge style leaves the left table horizontally for 30px at the
 * height of its terminal, so the point is 15px right of the left table's border.
 * `y` is the page y of the terminal: a column label centre for a foreign key relation,
 * or the table's vertical centre for many-to-many and inheritance (table to table).
 */
export async function relationPoint(page: Page, leftTable: string, y: number): Promise<Point> {
	const title = await titleCentre(page, leftTable);

	return { x: title.x + 100 + 15, y };
}

/** Vertical centre of a table with `columns` rows. */
export async function tableCentreY(page: Page, tableName: string, columns: number): Promise<number> {
	const title = await titleCentre(page, tableName);
	const top = title.y - 15;

	return top + (30 + 30 * columns) / 2;
}

export async function openRelationMenu(page: Page, point: Point): Promise<void> {
	await clickCanvasAt(page, point, { button: 'right' });
	await expect(page.getByRole('cell', { name: 'Usuń relację', exact: true })).toBeVisible();
}
