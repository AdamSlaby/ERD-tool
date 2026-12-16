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

    await openColumnMenu(page, 'Entity', 'ColumnId: typ INT');
    expect(await menuItems(page, 'Dodaj kolumnę')).toEqual([
        'Dodaj kolumnę',
        'Usuń kolumnę',
        'Primary key',
    ]);
    await clickMenuItem(page, 'Dodaj kolumnę');
    expect(await canvasText(page)).toBe('Entity\nColumnId: typ INT\nColumnName: typ VARCHAR(255)');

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

    await openColumnMenu(page, 'Entity', 'ColumnName: typ VARCHAR(255)');
    await clickMenuItem(page, 'Unique');
    await expect(canvas(page).getByAltText('unique')).toHaveCount(0);
    await expect(canvas(page).getByAltText('not null')).toHaveCount(1);

    await openColumnMenu(page, 'Entity', 'ColumnName: typ VARCHAR(255)');
    await clickMenuItem(page, 'Primary key');
    await expect(canvas(page).getByAltText('primary key')).toHaveCount(2);
    await expect(canvas(page).getByAltText('not null')).toHaveCount(0);
    await expect(canvas(page).getByAltText('unique')).toHaveCount(0);

    await openColumnMenu(page, 'Entity', 'ColumnId: typ INT');
    await clickMenuItem(page, 'Primary key');
    await expect(canvas(page).getByAltText('primary key')).toHaveCount(1);
    expect(await generateSql(page)).toMatchSnapshot('primary-key-moved.sql');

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

    await expect(
        canvas(page).getByText('ColumnName_FK: typ VARCHAR(255)', { exact: true }),
    ).toBeVisible();
    expect(await generateSql(page)).toMatchSnapshot('reference-column-changed.sql');

    await openColumnMenu(page, 'Book', 'ColumnName_FK: typ VARCHAR(255)');
    await clickMenuItem(page, 'Dodaj kolumnę');
    await expect(
        canvas(page).getByText('ColumnName: typ VARCHAR(255)', { exact: true }),
    ).toHaveCount(2);

    await openColumnMenu(page, 'Book', 'ColumnName_FK: typ VARCHAR(255)');
    await clickMenuItem(page, 'Usuń kolumnę');
    await expect(
        canvas(page).getByText('ColumnName_FK: typ VARCHAR(255)', { exact: true }),
    ).toHaveCount(0);
    expect(await canvasText(page)).toBe(
        'Author\nColumnId: typ INT\nColumnName: typ VARCHAR(255)\nBook\nColumnId: typ INT\nColumnName: typ VARCHAR(255)',
    );
    expect(await generateSql(page)).toMatchSnapshot('foreign-key-deleted.sql');
    expect(errors).toEqual([]);
});
