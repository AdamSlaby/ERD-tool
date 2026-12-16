export interface RelationCells {
	firstTable: mxCell;
	secondTable: mxCell;
}

/**
 * The value of a many-to-many edge: the two tables. Their primary keys are looked up when the SQL is generated, so
 * the join table follows a change of key.
 */
export class Relation {
	public readonly firstTable: mxCell;
	public readonly secondTable: mxCell;

	public constructor(cells: RelationCells) {
		this.firstTable = cells.firstTable;
		this.secondTable = cells.secondTable;
	}
}
