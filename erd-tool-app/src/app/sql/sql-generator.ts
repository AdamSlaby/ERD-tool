import type { ColumnSchema, ForeignKeySchema, ManyToManySchema, Schema, TableSchema } from './schema';

/** MySQL's limit for the length of an identifier. */
export const MAX_IDENTIFIER_LENGTH = 64;

/** The SQL that creates the schema: tables, then many-to-many join tables, then foreign keys. */
export function generateSql(schema: Schema): string {
	const constraintNames = new ConstraintNames();
	let sql = '';

	for (const table of schema.tables) {
		if (!table.isAbstract) {
			sql += createTable(table.name, columnsOf(table, schema));
		}
	}

	for (const relation of schema.manyToMany) {
		sql += createJoinTable(relation, constraintNames);
	}

	for (const foreignKey of schema.foreignKeys) {
		sql += addForeignKey(foreignKey, constraintNames);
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

function createJoinTable(relation: ManyToManySchema, constraintNames: ConstraintNames): string {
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
		addForeignKey(
			{
				table,
				column: firstColumn,
				referencedTable: relation.first.table,
				referencedColumn: relation.first.column,
			},
			constraintNames,
		) +
		addForeignKey(
			{
				table,
				column: secondColumn,
				referencedTable: relation.second.table,
				referencedColumn: relation.second.column,
			},
			constraintNames,
		)
	);
}

function addForeignKey(foreignKey: ForeignKeySchema, constraintNames: ConstraintNames): string {
	return (
		'ALTER TABLE ' +
		foreignKey.table +
		' ADD CONSTRAINT ' +
		constraintNames.next(foreignKey) +
		' FOREIGN KEY (' +
		foreignKey.column +
		') REFERENCES ' +
		foreignKey.referencedTable +
		'(' +
		foreignKey.referencedColumn +
		');\n\n'
	);
}

/**
 * Names foreign key constraints `fk_<table>_<column>`. MySQL wants them unique in the database and at most
 * 64 characters long: a name already given gets a counter, and a long name is cut short and ends in a hash
 * of the whole name, so that two long names that start alike stay apart.
 */
class ConstraintNames {
	private readonly used = new Set<string>();

	public next(foreignKey: ForeignKeySchema): string {
		const base = 'fk_' + foreignKey.table + '_' + foreignKey.column;
		let name = fitLength(base);

		for (let counter = 2; this.used.has(name); counter++) {
			name = fitLength(base + '_' + counter);
		}

		this.used.add(name);

		return name;
	}
}

function fitLength(name: string): string {
	if (name.length <= MAX_IDENTIFIER_LENGTH) {
		return name;
	}

	const hash = '_' + fnv1a(name);

	return name.slice(0, MAX_IDENTIFIER_LENGTH - hash.length) + hash;
}

/** The 32-bit FNV-1a hash of a string, as 8 hex digits: short, and the same on every run. */
function fnv1a(text: string): string {
	let hash = 0x811c9dc5;

	for (let i = 0; i < text.length; i++) {
		hash ^= text.charCodeAt(i);
		hash = Math.imul(hash, 0x01000193);
	}

	return (hash >>> 0).toString(16).padStart(8, '0');
}
