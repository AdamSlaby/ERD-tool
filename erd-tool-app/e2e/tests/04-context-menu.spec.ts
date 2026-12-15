import {
  test,
  expect,
  canvas,
  addTable,
  addTwoTables,
  canvasText,
  chooseRelationType,
  clickColumn,
  clickMenuItem,
  connectTables,
  generateSql,
  menuItems,
  openColumnMenu,
  openTableMenu,
} from './helpers';

// Scenario 8: context menus. Expected items and actions come from src/app/menu/context-menu.ts.

test('table menu: "Dodaj kolumnę" adds a column, "Usuń tabelę" deletes the table', async ({
  page,
  errors,
}) => {
  await addTable(page);

  await openTableMenu(page, 'Entity');
  // "Ustaw abstrakcję" is only offered when the table has an inheritance relation.
  expect(await menuItems(page, 'Usuń tabelę')).toEqual(['Usuń tabelę', 'Dodaj kolumnę']);
  await clickMenuItem(page, 'Dodaj kolumnę');
  expect(await canvasText(page)).toBe('Entity\nColumnId: typ INT\nColumnName: typ VARCHAR(255)');
  expect(await generateSql(page)).toMatchSnapshot('table-with-added-column.sql');

  await openTableMenu(page, 'Entity');
  await clickMenuItem(page, 'Usuń tabelę');
  await expect(canvas(page).getByText('Entity', { exact: true })).toHaveCount(0);
  expect(await canvasText(page)).toBe('');
  expect(await generateSql(page)).toMatchSnapshot('empty-diagram.sql');

  expect(errors).toEqual([]);
});

test('column menu: add, delete and toggle primary key / unique / not null', async ({
  page,
  errors,
}) => {
  await addTable(page);

  // Primary key column: no "Unique" / "Not null" items.
  await openColumnMenu(page, 'Entity', 'ColumnId: typ INT');
  expect(await menuItems(page, 'Dodaj kolumnę')).toEqual(['Dodaj kolumnę', 'Usuń kolumnę', 'Primary key']);
  // "Dodaj kolumnę" on a column adds a column to its table.
  await clickMenuItem(page, 'Dodaj kolumnę');
  expect(await canvasText(page)).toBe('Entity\nColumnId: typ INT\nColumnName: typ VARCHAR(255)');

  // Plain column: all five items.
  await openColumnMenu(page, 'Entity', 'ColumnName: typ VARCHAR(255)');
  expect(await menuItems(page, 'Dodaj kolumnę')).toEqual([
    'Dodaj kolumnę',
    'Usuń kolumnę',
    'Primary key',
    'Unique',
    'Not null',
  ]);
  await clickMenuItem(page, 'Unique');
  await expect(canvas(page).getByAltText('unique')).toHaveCount(1);

  await openColumnMenu(page, 'Entity', 'ColumnName: typ VARCHAR(255)');
  await clickMenuItem(page, 'Not null');
  await expect(canvas(page).getByAltText('not null')).toHaveCount(1);
  expect(await generateSql(page)).toMatchSnapshot('unique-not-null-from-menu.sql');

  // Toggling again switches them off.
  await openColumnMenu(page, 'Entity', 'ColumnName: typ VARCHAR(255)');
  await clickMenuItem(page, 'Unique');
  await expect(canvas(page).getByAltText('unique')).toHaveCount(0);
  await expect(canvas(page).getByAltText('not null')).toHaveCount(1);

  // "Primary key" on a plain column makes it a key and clears not null / unique.
  await openColumnMenu(page, 'Entity', 'ColumnName: typ VARCHAR(255)');
  await clickMenuItem(page, 'Primary key');
  await expect(canvas(page).getByAltText('primary key')).toHaveCount(2);
  await expect(canvas(page).getByAltText('not null')).toHaveCount(0);
  await expect(canvas(page).getByAltText('unique')).toHaveCount(0);

  // ... and on a key column switches the key off.
  await openColumnMenu(page, 'Entity', 'ColumnId: typ INT');
  await clickMenuItem(page, 'Primary key');
  await expect(canvas(page).getByAltText('primary key')).toHaveCount(1);
  expect(await generateSql(page)).toMatchSnapshot('primary-key-moved.sql');

  // "Usuń kolumnę" deletes the column from the canvas and from the SQL.
  await openColumnMenu(page, 'Entity', 'ColumnId: typ INT');
  await clickMenuItem(page, 'Usuń kolumnę');
  expect(await canvasText(page)).toBe('Entity\nColumnName: typ VARCHAR(255)');
  expect(await generateSql(page)).toMatchSnapshot('column-deleted.sql');

  expect(errors).toEqual([]);
});

test('foreign key menu: add, delete, and choose the reference column', async ({ page, errors }) => {
  await addTwoTables(page, 'Author', 'Book');

  // Give Author a second key candidate: a unique column.
  await openTableMenu(page, 'Author');
  await clickMenuItem(page, 'Dodaj kolumnę');
  await openColumnMenu(page, 'Author', 'ColumnName: typ VARCHAR(255)');
  await clickMenuItem(page, 'Unique');

  await chooseRelationType(page, 'one-to-many');
  await connectTables(page, 'Book', 'Author');
  await expect(canvas(page).getByText('ColumnId_FK: typ INT', { exact: true })).toBeVisible();

  // Clicking a foreign key column does not open the side form.
  await clickColumn(page, 'Book', 'ColumnId_FK: typ INT');
  await expect(page.getByRole('heading', { name: /^Tabela / })).toHaveCount(0);

  // Two reference candidates (primary key and unique) give a "Kolumna odniesienia" submenu.
  await openColumnMenu(page, 'Book', 'ColumnId_FK: typ INT');
  expect(await menuItems(page, 'Dodaj kolumnę')).toEqual([
    'Dodaj kolumnę',
    'Usuń kolumnę',
    'Kolumna odniesienia',
  ]);
  // mxgraph opens a submenu when its item is pressed (autoExpand is off), not on hover.
  await page.getByRole('cell', { name: 'Kolumna odniesienia', exact: true }).click();
  expect(await menuItems(page, 'ColumnName')).toEqual(['ColumnId', 'ColumnName']);
  await clickMenuItem(page, 'ColumnName');

  // The foreign key now points at the unique column and takes its name and type.
  await expect(canvas(page).getByText('ColumnName_FK: typ VARCHAR(255)', { exact: true })).toBeVisible();
  expect(await generateSql(page)).toMatchSnapshot('reference-column-changed.sql');

  // "Dodaj kolumnę" on a foreign key adds a plain column to the same table.
  await openColumnMenu(page, 'Book', 'ColumnName_FK: typ VARCHAR(255)');
  await clickMenuItem(page, 'Dodaj kolumnę');
  await expect(canvas(page).getByText('ColumnName: typ VARCHAR(255)', { exact: true })).toHaveCount(2);

  expect(errors).toEqual([]);

  // "Usuń kolumnę" on a foreign key removes it and its relation from the canvas.
  // Baseline behaviour of the Angular 11 app, recorded as it is (existing bugs, not
  // introduced by the migration):
  // - ContextMenu.deleteCell only removes plain columns from the table model, so the
  //   foreign key column and its ALTER TABLE stay in the generated SQL;
  // - the REMOVE_CELLS listener in Settings.setDeletedEdgeListener reads the edge's
  //   source terminal after it was detached and throws a TypeError, which Angular logs.
  await openColumnMenu(page, 'Book', 'ColumnName_FK: typ VARCHAR(255)');
  await clickMenuItem(page, 'Usuń kolumnę');
  await expect(canvas(page).getByText('ColumnName_FK: typ VARCHAR(255)', { exact: true })).toHaveCount(0);
  expect(await canvasText(page)).toBe(
    'Author\nColumnId: typ INT\nColumnName: typ VARCHAR(255)\nBook\nColumnId: typ INT\nColumnName: typ VARCHAR(255)',
  );
  expect(await generateSql(page)).toMatchSnapshot('foreign-key-deleted.sql');
  expect(errors).toHaveLength(1);
  expect(errors[0]).toMatch(/TypeError: Cannot read properties of null \(reading 'value'\)/);
});
