import {
  test,
  expect,
  canvas,
  addTable,
  clickColumn,
  generateSql,
  openTableMenu,
  clickMenuItem,
  canvasText,
  emptyCanvasPoint,
  clickCanvasAt,
} from './helpers';

const sideFormHeading = (page: import('@playwright/test').Page, table: string) =>
  page.getByRole('heading', { name: `Tabela ${table}` });

// Scenario 5: edit a column.
test('clicking a column opens the side form; "Zapisz" updates the canvas and the SQL', async ({
  page,
  errors,
}) => {
  await addTable(page);
  await clickColumn(page, 'Entity', 'ColumnId: typ INT');

  await expect(sideFormHeading(page, 'Entity')).toBeVisible();
  await expect(page.getByLabel('Nazwa kolumny')).toHaveValue('ColumnId');
  await expect(page.locator('#nameInput')).toHaveValue('ColumnId');
  await expect(page.locator('#typeSelect')).toHaveValue('INT');
  await expect(page.locator('#primaryKeyCheckbox')).toBeChecked();

  // All column types are offered, sorted alphabetically.
  const options = await page.locator('#typeSelect').getByRole('option').allInnerTexts();
  expect(options.map((o) => o.trim())).toEqual([
    'BIGINT', 'BINARY(32)', 'BIT(8)', 'BLOB', 'BOOLEAN', 'CHAR(255)', 'DATE', 'DATETIME',
    'DECIMAL(9,2)', 'DOUBLE', 'FLOAT(24)', 'INT', 'LONGBLOB', 'LONGTEXT', 'MEDIUMBLOB',
    'MEDIUMINT', 'MEDIUMTEXT', 'TEXT', 'TIME', 'TINYBLOB', 'TINYINT', 'TINYTEXT',
    'VARBINARY(255)', 'VARCHAR(255)',
  ]);

  await page.locator('#nameInput').fill('UserId');
  await page.locator('#typeSelect').selectOption('BIGINT');
  // Nothing changes on the canvas before saving.
  await expect(canvas(page).getByText('ColumnId: typ INT', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Zapisz' }).click();

  // Saving closes the form and updates the label.
  await expect(sideFormHeading(page, 'Entity')).toBeHidden();
  await expect(canvas(page).getByText('UserId: typ BIGINT', { exact: true })).toBeVisible();
  await expect(canvas(page).getByText('ColumnId: typ INT', { exact: true })).toHaveCount(0);
  expect(await canvasText(page)).toBe('Entity\nUserId: typ BIGINT');

  expect(await generateSql(page)).toMatchSnapshot('edited-column.sql');

  // Clicking empty canvas closes an open form without saving.
  await clickColumn(page, 'Entity', 'UserId: typ BIGINT');
  await expect(sideFormHeading(page, 'Entity')).toBeVisible();
  await page.locator('#nameInput').fill('Changed');
  await clickCanvasAt(page, await emptyCanvasPoint(page));
  await expect(sideFormHeading(page, 'Entity')).toBeHidden();
  await expect(canvas(page).getByText('UserId: typ BIGINT', { exact: true })).toBeVisible();

  expect(errors).toEqual([]);
});

// Scenario 6: column name validation.
test('invalid column names show their own error and do not change the column', async ({ page }) => {
  await addTable(page);
  await clickColumn(page, 'Entity', 'ColumnId: typ INT');
  await expect(sideFormHeading(page, 'Entity')).toBeVisible();

  const messages = {
    required: 'Musisz podać nazwę kolumny',
    reserved: 'Wpisałeś zarezerwowane słowo. Musisz podać inną nazwę',
    tooLong: 'Podana nazwa jest zbyt długa. Maksymalnie może mieć 63 znaki',
    pattern:
      'Podana nazwa może zawierać tylko cyfry, podstawowe litery łacińskie, dolar i podkreślenie.',
  };
  const nameInput = page.locator('#nameInput');
  const save = page.getByRole('button', { name: 'Zapisz' });

  const expectOnly = async (key: keyof typeof messages) => {
    for (const [k, text] of Object.entries(messages)) {
      const msg = page.getByText(text, { exact: true });
      if (k === key) await expect(msg).toBeVisible();
      else await expect(msg).toHaveCount(0);
    }
  };

  // No message before the form is submitted.
  await nameInput.fill('select');
  for (const text of Object.values(messages)) {
    await expect(page.getByText(text, { exact: true })).toHaveCount(0);
  }

  // Reserved word (any letter case).
  await save.click();
  await expectOnly('reserved');
  await expect(sideFormHeading(page, 'Entity')).toBeVisible();

  await nameInput.fill('SeLeCt');
  await save.click();
  await expectOnly('reserved');

  // A name with a space.
  await nameInput.fill('my column');
  await save.click();
  await expectOnly('pattern');

  // An empty name.
  await nameInput.fill('');
  await save.click();
  await expectOnly('required');

  // The form stays open and the column on the canvas is unchanged.
  await expect(sideFormHeading(page, 'Entity')).toBeVisible();
  await expect(canvas(page).getByText('ColumnId: typ INT', { exact: true })).toBeVisible();

  // A valid name clears the message and saves.
  await nameInput.fill('Valid_name$1');
  for (const text of Object.values(messages)) {
    await expect(page.getByText(text, { exact: true })).toHaveCount(0);
  }
  await save.click();
  await expect(sideFormHeading(page, 'Entity')).toBeHidden();
  await expect(canvas(page).getByText('Valid_name$1: typ INT', { exact: true })).toBeVisible();
});

// Scenario 7: primary key checkbox.
test('ticking "Klucz główny" disables "Unique" and "Not Null"', async ({ page, errors }) => {
  await addTable(page);
  // The default column is a primary key; add a plain one through the table menu.
  await openTableMenu(page, 'Entity');
  await clickMenuItem(page, 'Dodaj kolumnę');
  await expect(canvas(page).getByText('ColumnName: typ VARCHAR(255)', { exact: true })).toBeVisible();

  // Primary key column: the two checkboxes are disabled.
  await clickColumn(page, 'Entity', 'ColumnId: typ INT');
  await expect(page.getByLabel('Klucz główny')).toBeChecked();
  await expect(page.getByLabel('Unique')).toBeDisabled();
  await expect(page.getByLabel('Not Null')).toBeDisabled();

  // Plain column: enabled until the primary key box is ticked.
  await clickColumn(page, 'Entity', 'ColumnName: typ VARCHAR(255)');
  await expect(sideFormHeading(page, 'Entity')).toBeVisible();
  await expect(page.locator('#nameInput')).toHaveValue('ColumnName');
  const pk = page.getByLabel('Klucz główny');
  const unique = page.getByLabel('Unique');
  const notNull = page.getByLabel('Not Null');
  await expect(pk).not.toBeChecked();
  await expect(unique).toBeEnabled();
  await expect(notNull).toBeEnabled();

  await unique.check();
  await notNull.check();
  await pk.check();
  await expect(unique).toBeDisabled();
  await expect(notNull).toBeDisabled();

  await pk.uncheck();
  await expect(unique).toBeEnabled();
  await expect(notNull).toBeEnabled();
  await expect(unique).toBeChecked();
  await expect(notNull).toBeChecked();

  // Saving with the primary key ticked clears unique and not null.
  await pk.check();
  await page.getByRole('button', { name: 'Zapisz' }).click();
  await expect(sideFormHeading(page, 'Entity')).toBeHidden();
  await expect(canvas(page).getByAltText('primary key')).toHaveCount(2);
  await expect(canvas(page).getByAltText('unique')).toHaveCount(0);
  await expect(canvas(page).getByAltText('not null')).toHaveCount(0);
  expect(await generateSql(page)).toMatchSnapshot('two-primary-keys.sql');

  // Saving unique + not null without the primary key shows both icons.
  await clickColumn(page, 'Entity', 'ColumnName: typ VARCHAR(255)');
  await expect(page.getByLabel('Klucz główny')).toBeChecked();
  await page.getByLabel('Klucz główny').uncheck();
  await page.getByLabel('Unique').check();
  await page.getByLabel('Not Null').check();
  await page.getByRole('button', { name: 'Zapisz' }).click();
  await expect(canvas(page).getByAltText('primary key')).toHaveCount(1);
  await expect(canvas(page).getByAltText('unique')).toHaveCount(1);
  await expect(canvas(page).getByAltText('not null')).toHaveCount(1);
  expect(await canvasText(page)).toBe('Entity\nColumnId: typ INT\nColumnName: typ VARCHAR(255)');
  expect(await generateSql(page)).toMatchSnapshot('unique-not-null.sql');

  expect(errors).toEqual([]);
});
