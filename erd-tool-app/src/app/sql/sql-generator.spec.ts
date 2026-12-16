import type { ColumnSchema, Schema, TableSchema } from './schema';
import { generateSql } from './sql-generator';

function column(name: string, props: Partial<ColumnSchema> = {}): ColumnSchema {
	return { name, type: 'INT', primaryKey: false, unique: false, notNull: false, ...props };
}

function table(name: string, columns: ColumnSchema[], props: Partial<TableSchema> = {}): TableSchema {
	return { name, isAbstract: false, parent: null, columns, ...props };
}

function schema(props: Partial<Schema>): Schema {
	return { tables: [], manyToMany: [], foreignKeys: [], ...props };
}

describe('generateSql', () => {
	it('is empty for an empty diagram', () => {
		expect(generateSql(schema({}))).toBe('');
	});

	it('creates a table with its columns in order', () => {
		const person = table('Person', [column('Id', { primaryKey: true }), column('Name', { type: 'VARCHAR(255)' })]);

		expect(generateSql(schema({ tables: [person] }))).toBe(
			'\nCREATE TABLE IF NOT EXISTS Person (\n\tId INT PRIMARY KEY,\n\tName VARCHAR(255)\n);\n',
		);
	});

	it.each([
		[{ primaryKey: true }, 'Id INT PRIMARY KEY'],
		[{ unique: true }, 'Id INT UNIQUE'],
		[{ notNull: true }, 'Id INT NOT NULL'],
		[{ unique: true, notNull: true }, 'Id INT UNIQUE NOT NULL'],
		[{ type: 'VARCHAR(255)' }, 'Id VARCHAR(255)'],
	])('writes a column with %j as %j', (props, expected) => {
		expect(generateSql(schema({ tables: [table('Person', [column('Id', props)])] }))).toContain(
			`(\n\t${expected}\n);`,
		);
	});

	it('adds the parent columns, without the parent primary key, to an inherited table', () => {
		const person = table('Person', [column('Id', { primaryKey: true }), column('Name')]);
		const employee = table('Employee', [column('EmployeeId', { primaryKey: true })], { parent: 0 });

		expect(generateSql(schema({ tables: [person, employee] }))).toContain(
			'CREATE TABLE IF NOT EXISTS Employee (\n\tEmployeeId INT PRIMARY KEY,\n\tName INT\n);',
		);
	});

	it('follows a chain of parents', () => {
		const being = table('Being', [column('BeingId', { primaryKey: true }), column('Born')]);
		const person = table('Person', [column('PersonId', { primaryKey: true }), column('Name')], { parent: 0 });
		const employee = table('Employee', [column('EmployeeId', { primaryKey: true })], { parent: 1 });

		expect(generateSql(schema({ tables: [being, person, employee] }))).toContain(
			'CREATE TABLE IF NOT EXISTS Employee (\n\tEmployeeId INT PRIMARY KEY,\n\tName INT,\n\tBorn INT\n);',
		);
	});

	it('does not create an abstract table, but its children still inherit from it', () => {
		const person = table('Person', [column('Name')], { isAbstract: true });
		const employee = table('Employee', [column('EmployeeId', { primaryKey: true })], { parent: 0 });

		expect(generateSql(schema({ tables: [person, employee] }))).toBe(
			'\nCREATE TABLE IF NOT EXISTS Employee (\n\tEmployeeId INT PRIMARY KEY,\n\tName INT\n);\n',
		);
	});

	it('stops at an inheritance cycle instead of looping', () => {
		const first = table('First', [column('A')], { parent: 1 });
		const second = table('Second', [column('B')], { parent: 0 });

		expect(generateSql(schema({ tables: [first, second] }))).toContain(
			'CREATE TABLE IF NOT EXISTS First (\n\tA INT,\n\tB INT\n);',
		);
	});

	it('writes a foreign key as ALTER TABLE ... ADD CONSTRAINT, after the tables', () => {
		const sql = generateSql(
			schema({
				tables: [table('Book', [column('ColumnId_FK')])],
				foreignKeys: [
					{
						table: 'Book',
						column: 'ColumnId_FK',
						referencedTable: 'Author',
						referencedColumn: 'ColumnId',
						constraint: '1704110400000',
					},
				],
			}),
		);

		expect(sql).toBe(
			'\nCREATE TABLE IF NOT EXISTS Book (\n\tColumnId_FK INT\n);\n' +
				'ALTER TABLE Book ADD CONSTRAINT 1704110400000_ID FOREIGN KEY (ColumnId_FK) REFERENCES Author(ColumnId);\n\n',
		);
	});

	it('writes a many-to-many relation as a join table with a foreign key to each table', () => {
		const sql = generateSql(
			schema({
				manyToMany: [
					{
						first: { table: 'Book', column: 'Isbn', type: 'VARCHAR(13)' },
						second: { table: 'Author', column: 'Id', type: 'BIGINT' },
						constraints: { first: '1704110399990', second: '1704110400000' },
					},
				],
			}),
		);

		expect(sql).toBe(
			'\nCREATE TABLE IF NOT EXISTS Book_Author(\n' +
				'\tBook_Isbn VARCHAR(13) NOT NULL,\n' +
				'\tAuthor_Id BIGINT NOT NULL,\n' +
				'\tPRIMARY KEY(Book_Isbn, Author_Id)\n' +
				');\n' +
				'ALTER TABLE Book_Author ADD CONSTRAINT 1704110399990_ID FOREIGN KEY (Book_Isbn) REFERENCES Book(Isbn);\n\n' +
				'ALTER TABLE Book_Author ADD CONSTRAINT 1704110400000_ID FOREIGN KEY (Author_Id) REFERENCES Author(Id);\n\n',
		);
	});
});
