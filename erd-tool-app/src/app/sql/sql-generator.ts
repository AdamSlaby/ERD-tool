import type { ColumnSchema, ForeignKeySchema, ManyToManySchema, Schema, TableSchema } from './schema';

/** The SQL that creates the schema: tables, then many-to-many join tables, then foreign keys. */
export function generateSql(schema: Schema): string {
	let sql = '';

	for (const table of schema.tables) {
		if (!table.isAbstract) {
			sql += createTable(table.name, columnsOf(table, schema));
		}
	}

	for (const relation of schema.manyToMany) {
		sql += createJoinTable(relation);
	}

	for (const foreignKey of schema.foreignKeys) {
		sql += addForeignKey(foreignKey);
	}

	return sql;
}

/** A table's own columns, then the columns it inherits: every ancestor's columns except its primary key. */
function columnsOf(table: TableSchema, schema: Schema): ColumnSchema[] {
	const columns = [...table.columns];
	const visited = new Set([table]);

	for (let ancestor = parentOf(table, schema); ancestor !== null; ancestor = parentOf(ancestor, schema)) {
		// Cycles are refused when a relation is drawn; this only keeps a bad schema from looping.
		if (visited.has(ancestor)) {
			break;
		}

		visited.add(ancestor);
		columns.push(...ancestor.columns.filter((column) => !column.primaryKey));
	}

	return columns;
}

function parentOf(table: TableSchema, schema: Schema): TableSchema | null {
	return table.parent === null ? null : (schema.tables[table.parent] ?? null);
}

function createTable(name: string, columns: ColumnSchema[]): string {
	const lines = columns.map((column) => '\n\t' + columnDefinition(column));

	return '\nCREATE TABLE IF NOT EXISTS ' + name + ' (' + lines.join(',') + '\n);\n';
}

function columnDefinition(column: ColumnSchema): string {
	let sql = column.name + ' ' + column.type;

	if (column.primaryKey) {
		sql += ' PRIMARY KEY';
	}

	if (column.unique) {
		sql += ' UNIQUE';
	}

	if (column.notNull) {
		sql += ' NOT NULL';
	}

	return sql;
}

function createJoinTable(relation: ManyToManySchema): string {
	const table = relation.first.table + '_' + relation.second.table;
	const firstColumn = relation.first.table + '_' + relation.first.column;
	const secondColumn = relation.second.table + '_' + relation.second.column;

	return (
		'\nCREATE TABLE IF NOT EXISTS ' +
		table +
		'(\n\t' +
		firstColumn +
		' ' +
		relation.first.type +
		' NOT NULL,\n\t' +
		secondColumn +
		' ' +
		relation.second.type +
		' NOT NULL,\n\tPRIMARY KEY(' +
		firstColumn +
		', ' +
		secondColumn +
		')\n);\n' +
		addForeignKey({
			table,
			column: firstColumn,
			referencedTable: relation.first.table,
			referencedColumn: relation.first.column,
			constraint: relation.constraints.first,
		}) +
		addForeignKey({
			table,
			column: secondColumn,
			referencedTable: relation.second.table,
			referencedColumn: relation.second.column,
			constraint: relation.constraints.second,
		})
	);
}

function addForeignKey(foreignKey: ForeignKeySchema): string {
	return (
		'ALTER TABLE ' +
		foreignKey.table +
		' ADD CONSTRAINT ' +
		foreignKey.constraint +
		'_ID FOREIGN KEY (' +
		foreignKey.column +
		') REFERENCES ' +
		foreignKey.referencedTable +
		'(' +
		foreignKey.referencedColumn +
		');\n\n'
	);
}
