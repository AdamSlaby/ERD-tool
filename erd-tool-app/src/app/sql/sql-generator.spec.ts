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

	it('writes a foreign key as ALTER TABLE ... ADD CONSTRAINT fk_<table>_<column>, after the tables', () => {
		const sql = generateSql(
			schema({
				tables: [table('Book', [column('ColumnId_FK')])],
				foreignKeys: [
					{
						table: 'Book',
						column: 'ColumnId_FK',
						referencedTable: 'Author',
						referencedColumn: 'ColumnId',
					},
				],
			}),
		);

		expect(sql).toBe(
			'\nCREATE TABLE IF NOT EXISTS Book (\n\tColumnId_FK INT\n);\n' +
				'ALTER TABLE Book ADD CONSTRAINT fk_Book_ColumnId_FK FOREIGN KEY (ColumnId_FK) REFERENCES Author(ColumnId);\n\n',
		);
	});

	it('writes a many-to-many relation as a join table, keyed by both primary keys, after the tables', () => {
		const book = table('Book', [column('Isbn', { type: 'VARCHAR(13)', primaryKey: true })]);
		const author = table('Author', [column('Id', { type: 'BIGINT', primaryKey: true })]);
		const sql = generateSql(schema({ tables: [book, author], manyToMany: [{ first: 0, second: 1 }] }));

		expect(sql).toBe(
			'\nCREATE TABLE IF NOT EXISTS Book (\n\tIsbn VARCHAR(13) PRIMARY KEY\n);\n' +
				'\nCREATE TABLE IF NOT EXISTS Author (\n\tId BIGINT PRIMARY KEY\n);\n' +
				'\nCREATE TABLE IF NOT EXISTS Book_Author (\n' +
				'\tBook_Isbn VARCHAR(13) NOT NULL,\n' +
				'\tAuthor_Id BIGINT NOT NULL,\n' +
				'\tPRIMARY KEY (Book_Isbn, Author_Id)\n' +
				');\n' +
				'ALTER TABLE Book_Author ADD CONSTRAINT fk_Book_Author_Book_Isbn FOREIGN KEY (Book_Isbn) REFERENCES Book(Isbn);\n\n' +
				'ALTER TABLE Book_Author ADD CONSTRAINT fk_Book_Author_Author_Id FOREIGN KEY (Author_Id) REFERENCES Author(Id);\n\n',
		);
	});

	it('writes the foreign keys of the join tables after those of the tables', () => {
		const book = table('Book', [column('Id', { primaryKey: true }), column('AuthorId')]);
		const author = table('Author', [column('Id', { primaryKey: true })]);
		const sql = generateSql(
			schema({
				tables: [book, author],
				manyToMany: [{ first: 0, second: 1 }],
				foreignKeys: [{ table: 'Book', column: 'AuthorId', referencedTable: 'Author', referencedColumn: 'Id' }],
			}),
		);

		expect([...sql.matchAll(/ALTER TABLE (\S+) ADD CONSTRAINT (\S+)/g)].map((match) => match[2])).toEqual([
			'fk_Book_AuthorId',
			'fk_Book_Author_Book_Id',
			'fk_Book_Author_Author_Id',
		]);
	});

	it('refuses a many-to-many relation to a table without a single-column primary key', () => {
		const book = table('Book', [column('Id', { primaryKey: true }), column('Edition', { primaryKey: true })]);
		const author = table('Author', [column('Id', { primaryKey: true })]);

		expect(() => generateSql(schema({ tables: [book, author], manyToMany: [{ first: 0, second: 1 }] }))).toThrow();
	});

	it('writes a composite primary key as one PRIMARY KEY clause, and a single key inline', () => {
		const sql = generateSql(
			schema({
				tables: [
					table('Edition', [
						column('BookId', { primaryKey: true }),
						column('Number', { primaryKey: true }),
						column('Title', { notNull: true }),
					]),
				],
			}),
		);

		expect(sql).toBe(
			'\nCREATE TABLE IF NOT EXISTS Edition (\n' +
				'\tBookId INT,\n' +
				'\tNumber INT,\n' +
				'\tTitle INT NOT NULL,\n' +
				'\tPRIMARY KEY (BookId, Number)\n' +
				');\n',
		);
	});

	it('does not count inherited columns into the primary key', () => {
		const person = table('Person', [column('Id', { primaryKey: true }), column('Name')]);
		const employee = table('Employee', [column('EmployeeId', { primaryKey: true })], { parent: 0 });

		expect(generateSql(schema({ tables: [person, employee] }))).toContain(
			'Employee (\n\tEmployeeId INT PRIMARY KEY,\n\tName INT\n);',
		);
	});

	describe('constraint names', () => {
		function constraintNames(foreignKeys: Schema['foreignKeys']): string[] {
			const sql = generateSql(schema({ foreignKeys }));

			return [...sql.matchAll(/ADD CONSTRAINT (\S+)/g)].map((match) => match[1] ?? '');
		}

		const foreignKey = (table: string, column: string): Schema['foreignKeys'][number] => ({
			table,
			column,
			referencedTable: 'Author',
			referencedColumn: 'Id',
		});

		it('adds a counter to a name that is already taken', () => {
			// fk_A_B_C both times: table A_B with column C, and table A with column B_C.
			expect(constraintNames([foreignKey('A_B', 'C'), foreignKey('A', 'B_C'), foreignKey('A', 'B_C')])).toEqual([
				'fk_A_B_C',
				'fk_A_B_C_2',
				'fk_A_B_C_3',
			]);
		});

		it('keeps a name of 64 characters and shortens a longer one to 64, ending in a hash', () => {
			const table = 'T'.repeat(30);
			const fits = 'C'.repeat(64 - 'fk_'.length - table.length - 1);
			const [kept, shortened, other] = constraintNames([
				foreignKey(table, fits),
				foreignKey(table, fits + 'X'),
				foreignKey(table, fits + 'Y'),
			]);

			expect(kept).toBe('fk_' + table + '_' + fits);
			expect(shortened).toHaveLength(64);
			expect(shortened).toMatch(/^fk_T+_C+_[0-9a-f]{8}$/);
			expect(other).toHaveLength(64);
			expect(other).not.toBe(shortened);
		});

		it('gives the same names on every run', () => {
			const foreignKeys = [foreignKey('T'.repeat(40), 'C'.repeat(40)), foreignKey('Book', 'AuthorId')];

			expect(constraintNames(foreignKeys)).toEqual(constraintNames(foreignKeys));
		});
	});
});
