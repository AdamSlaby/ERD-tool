import { Utility } from '../logic/utility';
import { SqlGeneratorStrategy } from './sql-generator-strategy';

export interface ForeignKeyCells {
    referenceTable: mxCell;
    referenceColumn: mxCell;
    sourceTable: mxCell;
    column: mxCell;
}

export class ForeignKey implements SqlGeneratorStrategy {
    public referenceTable: mxCell;
    public referenceColumn: mxCell;
    private sourceTable: mxCell;
    public column: mxCell;
    private constraint: string;

    public constructor(cells: ForeignKeyCells) {
        this.referenceTable = cells.referenceTable;
        this.referenceColumn = cells.referenceColumn;
        this.sourceTable = cells.sourceTable;
        this.column = cells.column;
        this.constraint = Date.now().toString();
    }

    public generateSql(): string {
        return Utility.getSqlRelation({
            table: Utility.tableOf(this.sourceTable).name,
            column: Utility.columnOf(this.column).name,
            referencedTable: Utility.tableOf(this.referenceTable).name,
            referencedColumn: Utility.columnOf(this.referenceColumn).name,
            constraint: this.constraint,
        });
    }
}
