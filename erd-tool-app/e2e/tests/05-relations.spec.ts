import { Page } from '@playwright/test';
import {
  test,
  expect,
  canvas,
  addTwoTables,
  canvasText,
  chooseRelationType,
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
  tableCentreY,
  RelationType,
} from './helpers';

// Scenario 9: relations. "Book" is on the left, "Author" on the right; every relation is
// drawn from Book (source) to Author (target).

async function bookToAuthor(page: Page, type: RelationType) {
  await addTwoTables(page, 'Author', 'Book');
  await chooseRelationType(page, type);
  await connectTables(page, 'Book', 'Author');
}

for (const type of ['one-to-one', 'one-to-many'] as const) {
  test(`${type}: adds a foreign key column to the source table`, async ({ page, errors, dialogs }) => {
    await bookToAuthor(page, type);

    await expect(canvas(page).getByText('ColumnId_FK: typ INT', { exact: true })).toBeVisible();
    expect(await canvasText(page)).toBe(
      'Author\nColumnId: typ INT\nBook\nColumnId: typ INT\nColumnId_FK: typ INT',
    );
    // Two primary key icons and one foreign key icon. (Fixed in Session 1b: the foreign
    // key icon's alt text was "primary key" as well.)
    await expect(canvas(page).getByAltText('primary key')).toHaveCount(2);
    await expect(canvas(page).getByAltText('foreign key')).toHaveCount(1);
    // A one-to-one foreign key is unique; that is what tells the two apart in the SQL.
    // (Added in Session 1b: before, both types produced identical SQL.)
    await expect(canvas(page).getByAltText('unique')).toHaveCount(type === 'one-to-one' ? 1 : 0);
    // The foreign key belongs to Book.
    await columnPoint(page, 'Book', 'ColumnId_FK: typ INT');
    // A relation menu exists at the edge.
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

test('many-to-many: generates a join table and no foreign key column', async ({ page, errors, dialogs }) => {
  await bookToAuthor(page, 'many-to-many');

  // Both tables keep only their own columns.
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

  // No columns are added on the canvas.
  expect(await canvasText(page)).toBe(
    'Person\nColumnId: typ INT\nColumnName: typ VARCHAR(255)\nEmployee\nColumnId: typ INT',
  );
  await openRelationMenu(page, await relationPoint(page, 'Employee', await tableCentreY(page, 'Employee', 1)));
  await closeMenu(page, 'Usuń relację');

  expect(await generateSql(page)).toMatchSnapshot('inheritance.sql');
  expect(dialogs).toEqual([]);
  expect(errors).toEqual([]);
});

// Scenario 8, continued: "Ustaw abstrakcję" needs an inheritance relation.
test('table menu: "Ustaw abstrakcję" makes the parent abstract', async ({ page, errors, dialogs }) => {
  await addTwoTables(page, 'Person', 'Employee');
  await openTableMenu(page, 'Person');
  await clickMenuItem(page, 'Dodaj kolumnę');
  await chooseRelationType(page, 'inheritance');
  await connectTables(page, 'Employee', 'Person');

  // Both ends of an inheritance relation offer the item.
  await openTableMenu(page, 'Employee');
  expect(await menuItems(page, 'Usuń tabelę')).toEqual(['Usuń tabelę', 'Dodaj kolumnę', 'Ustaw abstrakcję']);
  await closeMenu(page, 'Usuń tabelę');
  await openTableMenu(page, 'Person');
  expect(await menuItems(page, 'Usuń tabelę')).toEqual(['Usuń tabelę', 'Dodaj kolumnę', 'Ustaw abstrakcję']);
  await clickMenuItem(page, 'Ustaw abstrakcję');

  // The abstract table loses its primary key and is left out of the SQL.
  expect(await canvasText(page)).toBe(
    'Person\nColumnName: typ VARCHAR(255)\nEmployee\nColumnId: typ INT',
  );
  expect(await generateSql(page)).toMatchSnapshot('abstract-parent.sql');

  // An abstract table cannot take part in a foreign key relation.
  await chooseRelationType(page, 'one-to-many');
  await connectTables(page, 'Employee', 'Person');
  await expect.poll(() => dialogs.length).toBe(1);
  expect(dialogs[0]).toBe('alert: Żadna z tabel nie może być abstrakcyjna');
  await expect(canvas(page).getByText(/_FK: typ/)).toHaveCount(0);

  expect(errors).toEqual([]);
});

test('relations that need a primary key show an alert and are not created', async ({ page, dialogs, errors }) => {
  await addTwoTables(page, 'Author', 'Book');
  // Remove Author's primary key.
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

// Scenario 10: deleting a relation, or a table at one end of it.

test('deleting a one-to-many relation removes the foreign key column', async ({ page, errors }) => {
  await bookToAuthor(page, 'one-to-many');
  const fk = await columnPoint(page, 'Book', 'ColumnId_FK: typ INT');
  await openRelationMenu(page, await relationPoint(page, 'Book', fk.y));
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

async function personAndEmployee(page: Page) {
  await addTwoTables(page, 'Person', 'Employee');
  await openTableMenu(page, 'Person');
  await clickMenuItem(page, 'Dodaj kolumnę');
  await chooseRelationType(page, 'inheritance');
  await connectTables(page, 'Employee', 'Person');
}

// Added in Session 1b: before, the reverse relation was created, and generating the SQL
// recursed forever (Table.generateSql follows Table.parent).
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

  // The SQL is that of the single Employee -> Person relation.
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

  // The relation is gone, and Employee no longer inherits Person's columns in the SQL.
  // (Fixed in Session 1b: before, nothing cleared Table.parent, so they stayed.)
  await openTableMenu(page, 'Employee');
  expect(await menuItems(page, 'Usuń tabelę')).toEqual(['Usuń tabelę', 'Dodaj kolumnę']);
  await closeMenu(page, 'Usuń tabelę');
  expect(await generateSql(page)).toMatchSnapshot('inheritance-relation-deleted.sql');
  expect(errors).toEqual([]);
});
