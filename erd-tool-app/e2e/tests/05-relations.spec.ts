import { Page } from '@playwright/test';

import {
	test,
	expect,
	canvas,
	addTwoTables,
	canvasText,
	chooseRelationType,
	chooseRelationTypeWithKey,
	clickMenuItem,
	closeMenu,
	columnPoint,
	connectTables,
	generateSql,
	menuItems,
	openColumnMenu,
	openRelationMenu,
	openTableMenu,
	relationPoint,
	renameTable,
	requestSql,
	tableCentreY,
	RelationType,
} from './helpers';

// "Book" is on the left, "Author" on the right; every relation is drawn from Book
// (source) to Author (target).

async function bookToAuthor(page: Page, type: RelationType): Promise<void> {
	await addTwoTables(page, 'Author', 'Book');
	await chooseRelationType(page, type);
	await connectTables(page, 'Book', 'Author');
}

for (const type of ['one-to-one', 'one-to-many'] as const) {
	test(`${type}: adds a foreign key column to the source table`, async ({ page, errors, dialogs }) => {
		await bookToAuthor(page, type);

		await expect(canvas(page).getByText('ColumnId_FK: typ INT', { exact: true })).toBeVisible();
		expect(await canvasText(page)).toBe('Author\nColumnId: typ INT\nBook\nColumnId: typ INT\nColumnId_FK: typ INT');
		await expect(canvas(page).getByAltText('primary key')).toHaveCount(2);
		await expect(canvas(page).getByAltText('foreign key')).toHaveCount(1);
		await expect(canvas(page).getByAltText('unique')).toHaveCount(type === 'one-to-one' ? 1 : 0);
		// Fails unless the label is under Book's title: the foreign key is in Book.
		await columnPoint(page, 'Book', 'ColumnId_FK: typ INT');
		await openRelationMenu(
			page,
			await relationPoint(page, 'Book', (await columnPoint(page, 'Book', 'ColumnId_FK: typ INT')).y),
		);
		expect(await menuItems(page, 'Usuń relację')).toEqual(['Usuń relację']);
		await closeMenu(page, 'Usuń relację');

		expect(await generateSql(page)).toMatchSnapshot(`${type}.sql`);
		expect(dialogs).toEqual([]);
		expect(errors).toEqual([]);
	});
}

// The default relation type is one to one, so a key press that does nothing fails here.
for (const [key, type] of [
	['Space', 'one-to-many'],
	['Enter', 'many-to-many'],
] as const) {
	test(`${key} on a relation button chooses ${type}`, async ({ page, errors }) => {
		await addTwoTables(page, 'Author', 'Book');
		await chooseRelationTypeWithKey(page, type, key);
		await expect(page.getByTestId(`relation-${type}`)).toHaveAttribute('aria-checked', 'true');
		await connectTables(page, 'Book', 'Author');

		expect(await generateSql(page)).toMatchSnapshot(`${type}.sql`);
		expect(errors).toEqual([]);
	});
}

test('many-to-many: generates a join table and no foreign key column', async ({ page, errors, dialogs }) => {
	await bookToAuthor(page, 'many-to-many');

	expect(await canvasText(page)).toBe('Author\nColumnId: typ INT\nBook\nColumnId: typ INT');
	await openRelationMenu(page, await relationPoint(page, 'Book', await tableCentreY(page, 'Book', 1)));
	expect(await menuItems(page, 'Usuń relację')).toEqual(['Usuń relację']);
	await closeMenu(page, 'Usuń relację');

	expect(await generateSql(page)).toMatchSnapshot('many-to-many.sql');
	expect(dialogs).toEqual([]);
	expect(errors).toEqual([]);
});

test('inheritance: the child table gets the parent columns except its primary key', async ({
	page,
	errors,
	dialogs,
}) => {
	await addTwoTables(page, 'Person', 'Employee');
	await openTableMenu(page, 'Person');
	await clickMenuItem(page, 'Dodaj kolumnę');

	// Without an inheritance relation there is no "Ustaw abstrakcję".
	await openTableMenu(page, 'Person');
	expect(await menuItems(page, 'Usuń tabelę')).toEqual(['Usuń tabelę', 'Dodaj kolumnę']);
	await closeMenu(page, 'Usuń tabelę');

	await chooseRelationType(page, 'inheritance');
	await connectTables(page, 'Employee', 'Person');

	expect(await canvasText(page)).toBe(
		'Person\nColumnId: typ INT\nColumnName: typ VARCHAR(255)\nEmployee\nColumnId: typ INT',
	);
	await openRelationMenu(page, await relationPoint(page, 'Employee', await tableCentreY(page, 'Employee', 1)));
	await closeMenu(page, 'Usuń relację');

	expect(await generateSql(page)).toMatchSnapshot('inheritance.sql');
	expect(dialogs).toEqual([]);
	expect(errors).toEqual([]);
});

test('table menu: "Ustaw abstrakcję" makes the parent abstract', async ({ page, errors, dialogs }) => {
	await addTwoTables(page, 'Person', 'Employee');
	await openTableMenu(page, 'Person');
	await clickMenuItem(page, 'Dodaj kolumnę');
	await chooseRelationType(page, 'inheritance');
	await connectTables(page, 'Employee', 'Person');

	await openTableMenu(page, 'Employee');
	expect(await menuItems(page, 'Usuń tabelę')).toEqual(['Usuń tabelę', 'Dodaj kolumnę', 'Ustaw abstrakcję']);
	await closeMenu(page, 'Usuń tabelę');
	await openTableMenu(page, 'Person');
	expect(await menuItems(page, 'Usuń tabelę')).toEqual(['Usuń tabelę', 'Dodaj kolumnę', 'Ustaw abstrakcję']);
	await clickMenuItem(page, 'Ustaw abstrakcję');

	expect(await canvasText(page)).toBe('Person\nColumnName: typ VARCHAR(255)\nEmployee\nColumnId: typ INT');
	expect(await generateSql(page)).toMatchSnapshot('abstract-parent.sql');

	await chooseRelationType(page, 'one-to-many');
	await connectTables(page, 'Employee', 'Person');
	await expect.poll(() => dialogs.length).toBe(1);
	expect(dialogs[0]).toBe('alert: Żadna z tabel nie może być abstrakcyjna');
	await expect(canvas(page).getByText(/_FK: typ/)).toHaveCount(0);

	expect(errors).toEqual([]);
});

test('a many-to-many relation uses the primary keys the tables have when the SQL is generated', async ({
	page,
	errors,
}) => {
	await bookToAuthor(page, 'many-to-many');
	await openTableMenu(page, 'Author');
	await clickMenuItem(page, 'Dodaj kolumnę');
	await openColumnMenu(page, 'Author', 'ColumnName: typ VARCHAR(255)');
	await clickMenuItem(page, 'Primary key');
	await openColumnMenu(page, 'Author', 'ColumnId: typ INT');
	await clickMenuItem(page, 'Primary key');

	expect(await generateSql(page)).toMatchSnapshot('many-to-many-key-changed.sql');
	expect(errors).toEqual([]);
});

test('relations to a table with a composite primary key show an alert and are not created', async ({
	page,
	dialogs,
	errors,
}) => {
	await addTwoTables(page, 'Author', 'Book');
	await openTableMenu(page, 'Author');
	await clickMenuItem(page, 'Dodaj kolumnę');
	await openColumnMenu(page, 'Author', 'ColumnName: typ VARCHAR(255)');
	await clickMenuItem(page, 'Primary key');
	await expect(canvas(page).getByAltText('primary key')).toHaveCount(3);

	await chooseRelationType(page, 'one-to-many');
	await connectTables(page, 'Book', 'Author');
	await expect.poll(() => dialogs.length).toBe(1);
	expect(dialogs[0]).toBe('alert: Docelowa tabela nie może mieć złożonego klucza głównego');

	await chooseRelationType(page, 'many-to-many');
	await connectTables(page, 'Book', 'Author');
	await expect.poll(() => dialogs.length).toBe(2);
	expect(dialogs[1]).toBe('alert: Żadna z tabel nie może mieć złożonego klucza głównego');

	expect(await canvasText(page)).toBe(
		'Author\nColumnId: typ INT\nColumnName: typ VARCHAR(255)\nBook\nColumnId: typ INT',
	);
	expect(errors).toEqual([]);
});

test('"Ustaw abstrakcję" twice makes the table concrete again, without its primary key', async ({ page, errors }) => {
	await addTwoTables(page, 'Person', 'Employee');
	await chooseRelationType(page, 'inheritance');
	await connectTables(page, 'Employee', 'Person');
	await openTableMenu(page, 'Person');
	await clickMenuItem(page, 'Ustaw abstrakcję');
	await openTableMenu(page, 'Person');
	await clickMenuItem(page, 'Ustaw abstrakcję');

	expect(await canvasText(page)).toBe('Person\nEmployee\nColumnId: typ INT');
	expect(errors).toEqual([]);
});

test('relations that need a primary key show an alert and are not created', async ({ page, dialogs, errors }) => {
	await addTwoTables(page, 'Author', 'Book');
	await openColumnMenu(page, 'Author', 'ColumnId: typ INT');
	await clickMenuItem(page, 'Primary key');

	await chooseRelationType(page, 'one-to-many');
	await connectTables(page, 'Book', 'Author');
	await expect.poll(() => dialogs.length).toBe(1);
	expect(dialogs[0]).toBe('alert: Docelowa tabela musi mieć klucz główny');

	await chooseRelationType(page, 'many-to-many');
	await connectTables(page, 'Book', 'Author');
	await expect.poll(() => dialogs.length).toBe(2);
	expect(dialogs[1]).toBe('alert: Obie tabele muszą mieć klucz główny');

	expect(await canvasText(page)).toBe('Author\nColumnId: typ INT\nBook\nColumnId: typ INT');
	expect(await generateSql(page)).toMatchSnapshot('no-relation.sql');
	expect(errors).toEqual([]);
});

test('deleting a one-to-many relation removes the foreign key column', async ({ page, errors }) => {
	await bookToAuthor(page, 'one-to-many');

	const foreignKey = await columnPoint(page, 'Book', 'ColumnId_FK: typ INT');

	await openRelationMenu(page, await relationPoint(page, 'Book', foreignKey.y));
	await clickMenuItem(page, 'Usuń relację');

	await expect(canvas(page).getByText('ColumnId_FK: typ INT', { exact: true })).toHaveCount(0);
	expect(await canvasText(page)).toBe('Author\nColumnId: typ INT\nBook\nColumnId: typ INT');
	expect(await generateSql(page)).toMatchSnapshot('one-to-many-relation-deleted.sql');
	expect(errors).toEqual([]);
});

test('deleting the referenced table of a one-to-many relation', async ({ page, errors }) => {
	await bookToAuthor(page, 'one-to-many');
	await openTableMenu(page, 'Author');
	await clickMenuItem(page, 'Usuń tabelę');

	await expect(canvas(page).getByText('Author', { exact: true })).toHaveCount(0);
	// The foreign key column goes with the relation.
	expect(await canvasText(page)).toBe('Book\nColumnId: typ INT');
	expect(await generateSql(page)).toMatchSnapshot('referenced-table-deleted.sql');
	expect(errors).toEqual([]);
});

test('deleting a many-to-many relation removes the join table', async ({ page, errors }) => {
	await bookToAuthor(page, 'many-to-many');
	await openRelationMenu(page, await relationPoint(page, 'Book', await tableCentreY(page, 'Book', 1)));
	await clickMenuItem(page, 'Usuń relację');

	expect(await generateSql(page)).toMatchSnapshot('many-to-many-relation-deleted.sql');
	expect(errors).toEqual([]);
});

async function personAndEmployee(page: Page): Promise<void> {
	await addTwoTables(page, 'Person', 'Employee');
	await openTableMenu(page, 'Person');
	await clickMenuItem(page, 'Dodaj kolumnę');
	await chooseRelationType(page, 'inheritance');
	await connectTables(page, 'Employee', 'Person');
}

test('an inheritance relation that would make a cycle shows an alert and is not created', async ({
	page,
	errors,
	dialogs,
}) => {
	await personAndEmployee(page);
	// Employee inherits from Person; Person inheriting from Employee would close a cycle.
	await connectTables(page, 'Person', 'Employee');
	await expect.poll(() => dialogs.length).toBe(1);
	expect(dialogs[0]).toBe('alert: Relacja dziedziczenia nie może tworzyć cyklu');

	expect(await generateSql(page)).toMatchSnapshot('inheritance.sql');
	expect(errors).toEqual([]);
});

test('deleting the parent table of an inheritance pair', async ({ page, errors }) => {
	await personAndEmployee(page);
	await openTableMenu(page, 'Person');
	await clickMenuItem(page, 'Usuń tabelę');

	await expect(canvas(page).getByText('Person', { exact: true })).toHaveCount(0);
	expect(await canvasText(page)).toBe('Employee\nColumnId: typ INT');
	// The child no longer has an inheritance relation.
	await openTableMenu(page, 'Employee');
	expect(await menuItems(page, 'Usuń tabelę')).toEqual(['Usuń tabelę', 'Dodaj kolumnę']);
	await closeMenu(page, 'Usuń tabelę');
	expect(await generateSql(page)).toMatchSnapshot('inheritance-parent-deleted.sql');
	expect(errors).toEqual([]);
});

test('deleting the child table of an inheritance pair', async ({ page, errors }) => {
	await personAndEmployee(page);
	await openTableMenu(page, 'Employee');
	await clickMenuItem(page, 'Usuń tabelę');

	await expect(canvas(page).getByText('Employee', { exact: true })).toHaveCount(0);
	expect(await canvasText(page)).toBe('Person\nColumnId: typ INT\nColumnName: typ VARCHAR(255)');
	expect(await generateSql(page)).toMatchSnapshot('inheritance-child-deleted.sql');
	expect(errors).toEqual([]);
});

test('deleting an inheritance relation', async ({ page, errors }) => {
	await personAndEmployee(page);
	await openRelationMenu(page, await relationPoint(page, 'Employee', await tableCentreY(page, 'Employee', 1)));
	await clickMenuItem(page, 'Usuń relację');

	await openTableMenu(page, 'Employee');
	expect(await menuItems(page, 'Usuń tabelę')).toEqual(['Usuń tabelę', 'Dodaj kolumnę']);
	await closeMenu(page, 'Usuń tabelę');
	expect(await generateSql(page)).toMatchSnapshot('inheritance-relation-deleted.sql');
	expect(errors).toEqual([]);
});

/** Generates the SQL, expecting it to be refused with exactly this alert, which the app also logs. */
async function expectRefused(
	page: Page,
	{ dialogs, errors }: { dialogs: string[]; errors: string[] },
	message: string,
): Promise<void> {
	await requestSql(page);
	await expect.poll(() => dialogs.length).toBe(1);
	expect(dialogs[0]).toBe(`alert: ${message}`);
	await expect(page.getByRole('dialog')).toHaveCount(0);
	expect(errors).toEqual([`console.error: ${message}`]);
}

test('a table left with no columns is reported instead of generating SQL', async ({ page, dialogs, errors }) => {
	await addTwoTables(page, 'Person', 'Employee');
	await chooseRelationType(page, 'inheritance');
	await connectTables(page, 'Employee', 'Person');
	await openTableMenu(page, 'Person');
	await clickMenuItem(page, 'Ustaw abstrakcję');
	await openTableMenu(page, 'Person');
	await clickMenuItem(page, 'Ustaw abstrakcję');
	expect(await canvasText(page)).toBe('Person\nEmployee\nColumnId: typ INT');

	await expectRefused(page, { dialogs, errors }, 'Tabela Person nie ma żadnej kolumny');
});

test('a generated name longer than MySQL allows is reported instead of generating SQL', async ({
	page,
	dialogs,
	errors,
}) => {
	const book = 'B'.repeat(33);
	const author = 'A'.repeat(33);

	await addTwoTables(page, 'Author', 'Book');
	await renameTable(page, 'Author', author);
	await renameTable(page, 'Book', book);
	await chooseRelationType(page, 'many-to-many');
	await connectTables(page, book, author);

	await expectRefused(
		page,
		{ dialogs, errors },
		`Nazwa ${book}_${author} jest zbyt długa. MySQL pozwala na najwyżej 64 znaki`,
	);
});

test('a foreign key to a column that is no longer a key is reported instead of generating SQL', async ({
	page,
	dialogs,
	errors,
}) => {
	await bookToAuthor(page, 'one-to-many');
	await openColumnMenu(page, 'Author', 'ColumnId: typ INT');
	await clickMenuItem(page, 'Primary key');

	await expectRefused(
		page,
		{ dialogs, errors },
		'Klucz obcy Book.ColumnId_FK musi wskazywać na jednokolumnowy klucz główny albo kolumnę Unique tabeli Author',
	);
});
