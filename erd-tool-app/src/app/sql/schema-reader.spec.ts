import { Utility } from '../logic/utility';
import { Column } from '../model/column';
import { ForeignKey } from '../model/foreign-key';
import { Relation } from '../model/relation';
import { Table } from '../model/table';
import { readSchema } from './schema-reader';

describe('readSchema', () => {
	let graph: mxGraph;

	beforeEach(() => {
		vi.useFakeTimers();
		vi.setSystemTime(new Date('2024-01-01T12:00:00Z'));
		graph = new mxEditor().graph;
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	/** Adds a table, which starts with a primary key column "ColumnId" as in the app. */
	function addTable(name: string): mxCell {
		return graph.addCell(new Table(name).getTableCell(), graph.getDefaultParent());
	}

	function addColumn(table: mxCell, column: Column): mxCell {
		return graph.addCell(column.getDefaultColumnCell(), table);
	}

	function read(): ReturnType<typeof readSchema> {
		return readSchema(graph.getModel(), graph.getDefaultParent());
	}

	it('reads tables and their columns in diagram order', () => {
		const person = addTable('Person');

		addColumn(person, Object.assign(new Column('Name'), { type: 'VARCHAR(255)', unique: true, notNull: true }));
		addTable('Book');

		expect(read()).toEqual({
			tables: [
				{
					name: 'Person',
					isAbstract: false,
					parent: null,
					columns: [
						{ name: 'ColumnId', type: 'INT', primaryKey: true, unique: false, notNull: false },
						{ name: 'Name', type: 'VARCHAR(255)', primaryKey: false, unique: true, notNull: true },
					],
				},
				{
					name: 'Book',
					isAbstract: false,
					parent: null,
					columns: [{ name: 'ColumnId', type: 'INT', primaryKey: true, unique: false, notNull: false }],
				},
			],
			manyToMany: [],
			foreignKeys: [],
		});
	});

	it('refers to a parent table by its index, and reads whether a table is abstract', () => {
		const person = addTable('Person');
		const employee = addTable('Employee');

		Utility.tableOf(employee).parent = Utility.tableOf(person);
		Utility.tableOf(person).isAbstract = true;

		const [first, second] = read().tables;

		expect(first).toMatchObject({ name: 'Person', isAbstract: true, parent: null });
		expect(second).toMatchObject({ name: 'Employee', isAbstract: false, parent: 0 });
	});

	it('reads a foreign key with the constraint named when it was created', () => {
		const author = addTable('Author');
		const book = addTable('Book');
		const authorKey = graph.getModel().getChildAt(author, 0);
		const foreignKeyColumn = new Column('ColumnId_FK');
		const foreignKeyCell = addColumn(book, foreignKeyColumn);

		foreignKeyColumn.foreignKey = new ForeignKey({
			referenceTable: author,
			referenceColumn: authorKey,
			column: foreignKeyCell,
		});
		vi.setSystemTime(new Date('2025-06-01T00:00:00Z'));

		expect(read().foreignKeys).toEqual([
			{
				table: 'Book',
				column: 'ColumnId_FK',
				referencedTable: 'Author',
				referencedColumn: 'ColumnId',
				constraint: '1704110400000',
			},
		]);

		Utility.tableOf(book).isAbstract = true;

		expect(read().foreignKeys).toEqual([]);
	});

	it('reads a many-to-many relation, with constraints named when the schema is read', () => {
		const book = addTable('Book');
		const author = addTable('Author');
		const edge = new mxCell(
			new Relation({
				firstTable: book,
				secondTable: author,
				firstPrimaryKey: graph.getModel().getChildAt(book, 0),
				secondPrimaryKey: graph.getModel().getChildAt(author, 0),
			}),
		);

		edge.setEdge(true);
		graph.addCell(edge, graph.getDefaultParent(), undefined, book, author);

		expect(read().manyToMany).toEqual([
			{
				first: { table: 'Book', column: 'ColumnId', type: 'INT' },
				second: { table: 'Author', column: 'ColumnId', type: 'INT' },
				constraints: { first: '1704110399990', second: '1704110400000' },
			},
		]);
		expect(read().tables.map((table) => table.name)).toEqual(['Book', 'Author']);
	});
});
