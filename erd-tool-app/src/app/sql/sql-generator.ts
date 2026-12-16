import type { ColumnSchema, ForeignKeySchema, ManyToManySchema, Schema, TableSchema } from './schema';

/** MySQL's limit for the length of an identifier. */
export const MAX_IDENTIFIER_LENGTH = 64;

/** The SQL that creates the schema: the tables, then the many-to-many join tables, then every foreign key. */
export function generateSql(schema: Schema): string {
	const constraintNames = new ConstraintNames();
	const joinTables = schema.manyToMany.map((relation) => joinTableOf(relation, schema));
	let sql = '';

	for (const table of schema.tables) {
		if (!table.isAbstract) {
			sql += createTable(table.name, columnsOf(table, schema));
		}
	}

	for (const joinTable of joinTables) {
		sql += createTable(joinTable.name, joinTable.columns);
	}

	for (const foreignKey of [...schema.foreignKeys, ...joinTables.flatMap((joinTable) => joinTable.foreignKeys)]) {
		sql += addForeignKey(foreignKey, constraintNames);
	}

	return sql;
}

/** The one primary key column of a table, or null if it has none or a composite key. */
export function singlePrimaryKeyOf(table: TableSchema): ColumnSchema | null {
	const keys = table.columns.filter((column) => column.primaryKey);

	return keys.length === 1 ? (keys[0] ?? null) : null;
}

/** A table's own columns, then the columns it inherits: every ancestor's columns except its primary key. */
export function columnsOf(table: TableSchema, schema: Schema): ColumnSchema[] {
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

interface JoinTable {
	name: string;
	columns: ColumnSchema[];
	foreignKeys: ForeignKeySchema[];
}

/**
 * The join table of a many-to-many relation, `<First>_<Second>`, keyed by a column `<Table>_<Key>` for each side.
 * Both tables need a single-column primary key; the checks before generation make sure they have one.
 */
export function joinTableOf(relation: ManyToManySchema, schema: Schema): JoinTable {
	const sides = [relation.first, relation.second].map((index) => {
		const table = schema.tables[index];
		const key = table === undefined ? null : singlePrimaryKeyOf(table);

		if (table === undefined || key === null) {
			throw new Error('A many-to-many relation needs two tables with a single-column primary key');
		}

		return { table, key, column: table.name + '_' + key.name };
	});
	const name = sides.map((side) => side.table.name).join('_');

	return {
		name,
		columns: sides.map((side) => ({
			name: side.column,
			type: side.key.type,
			primaryKey: true,
			unique: false,
			notNull: true,
		})),
		foreignKeys: sides.map((side) => ({
			table: name,
			column: side.column,
			referencedTable: side.table.name,
			referencedColumn: side.key.name,
		})),
	};
}

function parentOf(table: TableSchema, schema: Schema): TableSchema | null {
	return table.parent === null ? null : (schema.tables[table.parent] ?? null);
}

/** A single primary key is written on its column; a composite one as a PRIMARY KEY clause at the end. */
function createTable(name: string, columns: ColumnSchema[]): string {
	const keys = columns.filter((column) => column.primaryKey).map((column) => column.name);
	const composite = keys.length > 1;
	const lines = columns.map((column) => columnDefinition(column, !composite));

	if (composite) {
		lines.push('PRIMARY KEY (' + keys.join(', ') + ')');
	}

	return '\nCREATE TABLE IF NOT EXISTS ' + name + ' (' + lines.map((line) => '\n\t' + line).join(',') + '\n);\n';
}

function columnDefinition(column: ColumnSchema, inlinePrimaryKey: boolean): string {
	let sql = column.name + ' ' + column.type;

	if (column.primaryKey && inlinePrimaryKey) {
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
