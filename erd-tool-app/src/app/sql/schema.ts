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

/** A column a relation points at, with the table it belongs to. */
export interface KeySchema {
	table: string;
	column: string;
	type: string;
}

/** A many-to-many relation, generated as a join table with a foreign key to each side. */
export interface ManyToManySchema {
	first: KeySchema;
	second: KeySchema;
	constraints: { first: string; second: string };
}

/** table(column) references referencedTable(referencedColumn). */
export interface ForeignKeySchema {
	table: string;
	column: string;
	referencedTable: string;
	referencedColumn: string;
	constraint: string;
}
