export interface ForeignKeyCells {
	referenceTable: mxCell;
	referenceColumn: mxCell;
	column: mxCell;
}

export class ForeignKey {
	public referenceTable: mxCell;
	public referenceColumn: mxCell;
	public column: mxCell;

	public constructor(cells: ForeignKeyCells) {
		this.referenceTable = cells.referenceTable;
		this.referenceColumn = cells.referenceColumn;
		this.column = cells.column;
	}
}
