import { Utility } from '../logic/utility';
import { SqlGeneratorStrategy } from './sql-generator-strategy';

export class ForeignKey implements SqlGeneratorStrategy {
  public referenceTable: any;
  public referenceColumn: any;
  private sourceTable: any;
  public column: any;
  private constraint: string;

  // eslint-disable-next-line @typescript-eslint/max-params -- TEMPORARY: becomes a parameter object in Session 3, after the unit tests (step 8) exist
  public constructor(referenceTable: any, referenceColumn: any, sourceTable: any, column: any) {
    this.referenceTable = referenceTable;
    this.referenceColumn = referenceColumn;
    this.sourceTable = sourceTable;
    this.column = column;
    this.constraint = Date.now().toString();
  }

  public generateSql(): string {
    return Utility.getSqlRelation(
      this.sourceTable.value.name,
      this.column.value.name,
      this.referenceTable.value.name,
      this.referenceColumn.value.name,
      this.constraint,
    );
  }
}
