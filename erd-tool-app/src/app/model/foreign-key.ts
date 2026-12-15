import { Utility } from '../logic/utility';
import { SqlGeneratorStrategy } from './sql-generator-strategy';

export interface ForeignKeyCells {
  referenceTable: any;
  referenceColumn: any;
  sourceTable: any;
  column: any;
}

export class ForeignKey implements SqlGeneratorStrategy {
  public referenceTable: any;
  public referenceColumn: any;
  private sourceTable: any;
  public column: any;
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
      table: this.sourceTable.value.name,
      column: this.column.value.name,
      referencedTable: this.referenceTable.value.name,
      referencedColumn: this.referenceColumn.value.name,
      constraint: this.constraint,
    });
  }
}
