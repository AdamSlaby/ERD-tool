/** The diagram as plain data: everything the SQL generator needs, and nothing from mxgraph. */
export interface Schema {
	tables: TableSchema[];
	manyToMany: ManyToManySchema[];
	foreignKeys: ForeignKeySchema[];
}

export interface ColumnSchema {
	name: string;
	type: string;
	primaryKey: boolean;
	unique: boolean;
	notNull: boolean;
}

export interface TableSchema {
	name: string;
	isAbstract: boolean;
	/** Index in `Schema.tables` of the table this one inherits from. */
	parent: number | null;
	columns: ColumnSchema[];
}

/**
 * A many-to-many relation between two tables, given by their index in `Schema.tables`. It is generated as a join
 * table with a foreign key to the primary key of each side.
 */
export interface ManyToManySchema {
	first: number;
	second: number;
}

/** table(column) references referencedTable(referencedColumn). */
export interface ForeignKeySchema {
	table: string;
	column: string;
	referencedTable: string;
	referencedColumn: string;
}
