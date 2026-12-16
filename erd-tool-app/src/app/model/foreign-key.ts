export interface ForeignKeyCells {
	referenceTable: mxCell;
	referenceColumn: mxCell;
	column: mxCell;
}

export class ForeignKey {
	public referenceTable: mxCell;
	public referenceColumn: mxCell;
	public column: mxCell;
	public readonly constraint: string;

	public constructor(cells: ForeignKeyCells) {
		this.referenceTable = cells.referenceTable;
		this.referenceColumn = cells.referenceColumn;
		this.column = cells.column;
		this.constraint = Date.now().toString();
	}
}
