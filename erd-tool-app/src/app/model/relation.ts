export interface RelationCells {
	firstTable: mxCell;
	secondTable: mxCell;
	firstPrimaryKey: mxCell;
	secondPrimaryKey: mxCell;
}

/** The value of a many-to-many edge: the two tables and the primary keys the join table refers to. */
export class Relation {
	public readonly firstTable: mxCell;
	public readonly secondTable: mxCell;
	public readonly firstPrimaryKey: mxCell;
	public readonly secondPrimaryKey: mxCell;

	public constructor(cells: RelationCells) {
		this.firstTable = cells.firstTable;
		this.secondTable = cells.secondTable;
		this.firstPrimaryKey = cells.firstPrimaryKey;
		this.secondPrimaryKey = cells.secondPrimaryKey;
	}
}
