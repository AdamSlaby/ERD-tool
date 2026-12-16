import { Utility } from '../logic/utility';
import { Relation } from '../model/relation';
import type { Table } from '../model/table';
import type { ColumnSchema, ForeignKeySchema, KeySchema, ManyToManySchema, Schema, TableSchema } from './schema';

/** Reads the diagram under `parent` (the graph's default parent) as plain data. */
export function readSchema(model: mxGraphModel, parent: mxCell): Schema {
	const tableCells: mxCell[] = [];
	const manyToMany: ManyToManySchema[] = [];

	for (const child of childrenOf(model, parent)) {
		if (!model.isEdge(child)) {
			tableCells.push(child);
			continue;
		}

		const value = Utility.edgeValueOf(child);

		if (value instanceof Relation) {
			manyToMany.push(readManyToMany(value));
		}
	}

	const tables = tableCells.map((cell) => Utility.tableOf(cell));

	return {
		tables: tableCells.map((cell) => readTable(model, cell, tables)),
		manyToMany,
		foreignKeys: tableCells.flatMap((cell) => readForeignKeys(model, cell)),
	};
}

function childrenOf(model: mxGraphModel, cell: mxCell): mxCell[] {
	const children: mxCell[] = [];

	for (let i = 0; i < model.getChildCount(cell); i++) {
		children.push(model.getChildAt(cell, i));
	}

	return children;
}

function readTable(model: mxGraphModel, cell: mxCell, tables: Table[]): TableSchema {
	const table = Utility.tableOf(cell);
	const parentIndex = table.parent === null ? -1 : tables.indexOf(table.parent);

	return {
		name: table.name,
		isAbstract: table.isAbstract,
		parent: parentIndex === -1 ? null : parentIndex,
		columns: childrenOf(model, cell).map((columnCell) => readColumn(columnCell)),
	};
}

function readColumn(cell: mxCell): ColumnSchema {
	const { name, type, primaryKey, unique, notNull } = Utility.columnOf(cell);

	return { name, type, primaryKey, unique, notNull };
}

/** The foreign keys of a table's columns. An abstract table is not created, so neither are its foreign keys. */
function readForeignKeys(model: mxGraphModel, tableCell: mxCell): ForeignKeySchema[] {
	const table = Utility.tableOf(tableCell);

	if (table.isAbstract) {
		return [];
	}

	const foreignKeys: ForeignKeySchema[] = [];

	for (const cell of childrenOf(model, tableCell)) {
		const column = Utility.columnOf(cell);

		if (column.foreignKey !== null) {
			foreignKeys.push({
				table: table.name,
				column: column.name,
				referencedTable: Utility.tableOf(column.foreignKey.referenceTable).name,
				referencedColumn: Utility.columnOf(column.foreignKey.referenceColumn).name,
				constraint: column.foreignKey.constraint,
			});
		}
	}

	return foreignKeys;
}

function readManyToMany(relation: Relation): ManyToManySchema {
	const now = Date.now();

	return {
		first: keyOf(relation.firstTable, relation.firstPrimaryKey),
		second: keyOf(relation.secondTable, relation.secondPrimaryKey),
		constraints: { first: (now - 10).toString(), second: now.toString() },
	};
}

function keyOf(tableCell: mxCell, columnCell: mxCell): KeySchema {
	const column = Utility.columnOf(columnCell);

	return { table: Utility.tableOf(tableCell).name, column: column.name, type: column.type };
}
