import { Utility } from '../logic/utility';
import { Column } from '../model/column';
import { ForeignKey } from '../model/foreign-key';
import { Relation } from '../model/relation';
import { Table } from '../model/table';
import { readSchema } from './schema-reader';
import { generateSql } from './sql-generator';

describe('readSchema', () => {
	let graph: mxGraph;

	beforeEach(() => {
		graph = new mxEditor().graph;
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

	it('reads a foreign key, and none for an abstract table', () => {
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
		expect(read().foreignKeys).toEqual([
			{
				table: 'Book',
				column: 'ColumnId_FK',
				referencedTable: 'Author',
				referencedColumn: 'ColumnId',
			},
		]);

		Utility.tableOf(book).isAbstract = true;

		expect(read().foreignKeys).toEqual([]);
	});

	it('reads a many-to-many relation', () => {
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
			},
		]);
		expect(read().tables.map((table) => table.name)).toEqual(['Book', 'Author']);
	});

	it('gives two many-to-many relations in one diagram different constraint names', () => {
		const book = addTable('Book');
		const author = addTable('Author');
		const shop = addTable('Shop');

		for (const [first, second] of [
			[book, author],
			[book, shop],
		]) {
			const edge = new mxCell(
				new Relation({
					firstTable: first,
					secondTable: second,
					firstPrimaryKey: graph.getModel().getChildAt(first, 0),
					secondPrimaryKey: graph.getModel().getChildAt(second, 0),
				}),
			);

			edge.setEdge(true);
			graph.addCell(edge, graph.getDefaultParent(), undefined, first, second);
		}

		const names = [...generateSql(read()).matchAll(/ADD CONSTRAINT (\S+)/g)].map((match) => match[1]);

		expect(names).toHaveLength(4);
		expect(new Set(names).size).toBe(4);
	});
});
