import type { ColumnSchema, ForeignKeySchema, Schema, TableSchema } from './schema';
import { checkSchema } from './schema-checks';

const DUPLICATE_NAMES = 'Nazwy tabel muszą być unikalne oraz nazwy kolumn w danej tabeli muszą być unikalne';

function column(name: string, props: Partial<ColumnSchema> = {}): ColumnSchema {
	return { name, type: 'INT', primaryKey: false, unique: false, notNull: false, ...props };
}

function table(name: string, columns: ColumnSchema[], props: Partial<TableSchema> = {}): TableSchema {
	return { name, isAbstract: false, parent: null, columns, ...props };
}

const key = (name = 'Id'): ColumnSchema => column(name, { primaryKey: true });

function schema(props: Partial<Schema>): Schema {
	return { tables: [], manyToMany: [], foreignKeys: [], ...props };
}

function foreignKeyTo(referencedColumn: string): ForeignKeySchema {
	return { table: 'Book', column: 'AuthorKey', referencedTable: 'Author', referencedColumn };
}

describe('checkSchema', () => {
	it('finds nothing wrong with a valid schema', () => {
		const author = table('Author', [key(), column('Email', { unique: true })]);
		const book = table('Book', [key(), column('AuthorKey')]);

		expect(
			checkSchema(
				schema({
					tables: [author, book],
					foreignKeys: [foreignKeyTo('Id'), foreignKeyTo('Email')],
					manyToMany: [{ first: 0, second: 1 }],
				}),
			),
		).toEqual([]);
	});

	describe('duplicate names, reported with one message', () => {
		it.each([
			[
				'two tables, one of them abstract',
				[table('Person', [key()]), table('Person', [key()], { isAbstract: true })],
			],
			['two columns of a table', [table('Person', [key(), column('Name'), column('Name')])]],
			[
				'a column and an inherited one',
				[table('Person', [key(), column('Name')]), table('Employee', [key(), column('Name')], { parent: 0 })],
			],
		])('%s', (_, tables) => {
			expect(checkSchema(schema({ tables }))).toEqual([DUPLICATE_NAMES]);
		});

		it('a join table named like a table', () => {
			const tables = [table('Book', [key()]), table('Author', [key()]), table('Book_Author', [key()])];

			expect(checkSchema(schema({ tables, manyToMany: [{ first: 0, second: 1 }] }))).toEqual([DUPLICATE_NAMES]);
		});
	});

	describe('tables with no columns', () => {
		it('reports a table that would be created with no columns', () => {
			expect(checkSchema(schema({ tables: [table('Person', [])] }))).toEqual([
				'Tabela Person nie ma żadnej kolumny',
			]);
		});

		it('accepts an empty abstract table, and a table whose columns are all inherited', () => {
			const person = table('Person', [column('Name')], { isAbstract: true });
			const employee = table('Employee', [], { parent: 0 });
			const being = table('Being', [], { isAbstract: true });

			expect(checkSchema(schema({ tables: [person, employee, being] }))).toEqual([]);
		});
	});

	describe('names longer than 64 characters', () => {
		it('reports a generated foreign key column name', () => {
			const name = 'C'.repeat(63) + '_FK';

			expect(checkSchema(schema({ tables: [table('Book', [key(), column(name)])] }))).toEqual([
				`Nazwa ${name} jest zbyt długa. MySQL pozwala na najwyżej 64 znaki`,
			]);
		});

		it('reports a join table name and its key columns', () => {
			const first = 'B'.repeat(40);
			const second = 'A'.repeat(40);

			expect(
				checkSchema(
					schema({
						tables: [table(first, [key('BookIdentifierWithAVeryLongName')]), table(second, [key()])],
						manyToMany: [{ first: 0, second: 1 }],
					}),
				),
			).toEqual([
				`Nazwa ${first}_${second} jest zbyt długa. MySQL pozwala na najwyżej 64 znaki`,
				`Nazwa ${first}_BookIdentifierWithAVeryLongName jest zbyt długa. MySQL pozwala na najwyżej 64 znaki`,
			]);
		});

		it('accepts a name of exactly 64 characters', () => {
			expect(checkSchema(schema({ tables: [table('Book', [key('C'.repeat(64))])] }))).toEqual([]);
		});
	});

	describe('foreign keys', () => {
		const message =
			'Klucz obcy Book.AuthorKey musi wskazywać na jednokolumnowy klucz główny albo kolumnę Unique tabeli Author';
		const book = table('Book', [key(), column('AuthorKey')]);

		it('reports one that points at a column that is neither the primary key nor unique', () => {
			const author = table('Author', [key(), column('Name')]);

			expect(checkSchema(schema({ tables: [author, book], foreignKeys: [foreignKeyTo('Name')] }))).toEqual([
				message,
			]);
		});

		it('reports one that points at part of a composite primary key', () => {
			const author = table('Author', [key(), key('Edition')]);

			expect(checkSchema(schema({ tables: [author, book], foreignKeys: [foreignKeyTo('Id')] }))).toEqual([
				message,
			]);
		});
	});

	describe('many-to-many relations', () => {
		it('reports an abstract side', () => {
			const tables = [table('Book', [key()]), table('Author', [column('Name')], { isAbstract: true })];

			expect(checkSchema(schema({ tables, manyToMany: [{ first: 0, second: 1 }] }))).toEqual([
				'Relacja wiele do wielu między tabelami Book i Author: żadna z tabel nie może być abstrakcyjna',
				'Relacja wiele do wielu między tabelami Book i Author: obie tabele muszą mieć jednokolumnowy klucz główny',
			]);
		});

		it('reports a side without a single-column primary key', () => {
			const tables = [table('Book', [key(), key('Edition')]), table('Author', [key()])];

			expect(checkSchema(schema({ tables, manyToMany: [{ first: 0, second: 1 }] }))).toEqual([
				'Relacja wiele do wielu między tabelami Book i Author: obie tabele muszą mieć jednokolumnowy klucz główny',
			]);
		});
	});

	it('lists a problem found twice only once', () => {
		const tables = [table('Person', []), table('Person', [])];

		expect(checkSchema(schema({ tables }))).toEqual([DUPLICATE_NAMES, 'Tabela Person nie ma żadnej kolumny']);
	});
});
