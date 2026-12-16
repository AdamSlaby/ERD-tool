import {
	test,
	expect,
	canvas,
	addTable,
	afterNextRender,
	generateSql,
	moveTable,
	canvasText,
	boundingBoxOf,
	columnPoint,
	editLabel,
	titleCentre,
	clickCanvasAt,
	emptyCanvasPoint,
	grabPoint,
	selectionMarks,
	addTwoTables,
	chooseRelationType,
	connectTables,
} from './helpers';

test('adding a table shows "Entity" with a primary key column "ColumnId"', async ({ page, errors }) => {
	await addTable(page);
	await expect(canvas(page).getByText('Entity', { exact: true })).toBeVisible();
	await expect(canvas(page).getByText('ColumnId: typ INT', { exact: true })).toBeVisible();
	await expect(canvas(page).getByAltText('primary key')).toHaveCount(1);
	expect(await canvasText(page)).toBe('Entity\nColumnId: typ INT');
	expect(errors).toEqual([]);
});

test('"Plik" -> "Generuj sql" shows the SQL of one table in a modal', async ({ page, errors }) => {
	await addTable(page);
	await page.getByText('Plik', { exact: true }).click();
	await page.getByText('Generuj sql', { exact: true }).click();

	const dialog = page.getByRole('dialog');

	await expect(dialog).toBeVisible();
	await expect(dialog.getByRole('heading', { name: 'Kod sql' })).toBeVisible();

	const textarea = dialog.getByRole('textbox');

	await expect(textarea).toBeDisabled();
	// The heading is static and shows before Angular renders the text area's value.
	await afterNextRender(page);
	expect(await textarea.inputValue()).toMatchSnapshot('one-table.sql');

	// The text area fits inside the modal: it starts no further left than the heading and
	// ends no further right than the Close button (both inside the modal's padding). The
	// dialog element itself covers the whole page, so it cannot be measured.
	const heading = await boundingBoxOf(dialog.getByRole('heading', { name: 'Kod sql' }));
	const close = await boundingBoxOf(dialog.getByRole('button', { name: 'Close' }));
	const area = await boundingBoxOf(textarea);

	expect(area.x).toBeGreaterThanOrEqual(heading.x - 1);
	expect(area.x + area.width).toBeLessThanOrEqual(close.x + close.width + 1);

	await dialog.getByRole('button', { name: 'Close' }).click();
	await expect(dialog).toBeHidden();

	// Opening it again regenerates the same text (sqlCode is reset first).
	expect(await generateSql(page)).toMatchSnapshot('one-table.sql');
	expect(errors).toEqual([]);
});

test('two tables named "Entity" raise an alert and no modal opens', async ({ page, dialogs, errors }) => {
	await addTable(page);
	await moveTable(page, 'Entity', { dx: 450, dy: 0 });
	await addTable(page);
	await expect(canvas(page).getByText('Entity', { exact: true })).toHaveCount(2);

	await page.getByText('Plik', { exact: true }).click();
	await page.getByText('Generuj sql', { exact: true }).click();

	await expect.poll(() => dialogs.length).toBe(1);
	expect(dialogs[0]).toMatch(/^alert: Nazwy tabel muszą być unikalne/);
	expect(dialogs[0]).toBe(
		'alert: Nazwy tabel muszą być unikalne oraz nazwy kolumn w danej tabeli muszą być unikalne',
	);

	await expect(page.getByRole('dialog')).toHaveCount(0);
	await expect(page.getByText('Kod sql', { exact: true })).toHaveCount(0);
	// The app also logs the message with console.error.
	expect(errors).toEqual([
		'console.error: Nazwy tabel muszą być unikalne oraz nazwy kolumn w danej tabeli muszą być unikalne',
	]);
});

test('a name rejected while editing it on the canvas raises an alert that says why', async ({
	page,
	dialogs,
	errors,
}) => {
	await addTable(page);

	const title = await titleCentre(page, 'Entity');
	const tableLabel = { x: title.x + 40, y: title.y };

	await editLabel(page, tableLabel, 'select');
	await expect.poll(() => dialogs.length).toBe(1);
	expect(dialogs[0]).toBe('alert: Wpisałeś zarezerwowane słowo. Musisz podać inną nazwę');

	await editLabel(page, tableLabel, '');
	await expect.poll(() => dialogs.length).toBe(2);
	expect(dialogs[1]).toBe('alert: Musisz podać nazwę tabeli');

	await editLabel(page, await columnPoint(page, 'Entity', 'ColumnId: typ INT'), 'my column');
	await expect.poll(() => dialogs.length).toBe(3);
	expect(dialogs[2]).toBe(
		'alert: Podana nazwa może zawierać tylko cyfry, podstawowe litery łacińskie, dolar i podkreślenie.',
	);

	expect(await canvasText(page)).toBe('Entity\nColumnId: typ INT');
	expect(errors).toEqual([]);
});

test('a click on empty canvas clears the selection', async ({ page, errors }) => {
	await addTwoTables(page, 'Author', 'Book');
	await chooseRelationType(page, 'one-to-many');
	await connectTables(page, 'Book', 'Author');
	// The new relation is selected.
	await expect(selectionMarks(page)).not.toHaveCount(0);

	await clickCanvasAt(page, await emptyCanvasPoint(page));
	await expect(selectionMarks(page)).toHaveCount(0);

	await clickCanvasAt(page, await grabPoint(page, 'Book'));
	await expect(selectionMarks(page)).not.toHaveCount(0);
	await clickCanvasAt(page, await emptyCanvasPoint(page));
	await expect(selectionMarks(page)).toHaveCount(0);

	await clickCanvasAt(page, await columnPoint(page, 'Book', 'ColumnId: typ INT'));
	await expect(page.getByRole('heading', { name: 'Tabela Book' })).toBeVisible();
	await expect(selectionMarks(page)).not.toHaveCount(0);
	await clickCanvasAt(page, await emptyCanvasPoint(page));
	await expect(page.getByRole('heading', { name: 'Tabela Book' })).toBeHidden();
	await expect(selectionMarks(page)).toHaveCount(0);

	expect(errors).toEqual([]);
});
