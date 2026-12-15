import { Utility } from '../logic/utility';
import { SqlGeneratorStrategy } from './sql-generator-strategy';

export interface RelationCells {
  firstTable: any;
  secondTable: any;
  firstPrimaryKey: any;
  secondPrimaryKey: any;
}

export class Relation implements SqlGeneratorStrategy {
  private firstTable: any;
  private secondTable: any;
  private firstPrimaryKey: any;
  private secondPrimaryKey: any;

  public constructor(cells: RelationCells) {
    this.firstTable = cells.firstTable;
    this.secondTable = cells.secondTable;
    this.firstPrimaryKey = cells.firstPrimaryKey;
    this.secondPrimaryKey = cells.secondPrimaryKey;
  }

  public generateSql(): string {
    let sql = '';

    sql += this.generateAdditionalTable();
    sql += Utility.getSqlRelation({
      table: this.getAdditionalTableName(),
      column: this.getAdditionalTableColumn(1),
      referencedTable: this.firstTable.value.name,
      referencedColumn: this.firstPrimaryKey.value.name,
      constraint: (Date.now() - 10).toString(),
    });
    sql += Utility.getSqlRelation({
      table: this.getAdditionalTableName(),
      column: this.getAdditionalTableColumn(2),
      referencedTable: this.secondTable.value.name,
      referencedColumn: this.secondPrimaryKey.value.name,
      constraint: Date.now().toString(),
    });

    return sql;
  }

  private generateAdditionalTable(): string {
    return (
      '\nCREATE TABLE IF NOT EXISTS ' +
      this.getAdditionalTableName() +
      '(\n\t' +
      this.getAdditionalTableColumn(1) +
      ' ' +
      this.firstPrimaryKey.value.type +
      ' NOT NULL,\n\t' +
      this.getAdditionalTableColumn(2) +
      ' ' +
      this.secondPrimaryKey.value.type +
      ' NOT NULL,\n\t' +
      'PRIMARY KEY(' +
      this.getPrimaryKey() +
      ')\n);\n'
    );
  }

  private getAdditionalTableName(): string {
    return this.firstTable.value.name + '_' + this.secondTable.value.name;
  }

  private getPrimaryKey(): string {
    return (
      this.firstTable.value.name +
      '_' +
      this.firstPrimaryKey.value.name +
      ', ' +
      this.secondTable.value.name +
      '_' +
      this.secondPrimaryKey.value.name
    );
  }

  private getAdditionalTableColumn(columnNumber: number): string {
    if (columnNumber === 1) {
      return this.firstTable.value.name + '_' + this.firstPrimaryKey.value.name;
    } else {
      return this.secondTable.value.name + '_' + this.secondPrimaryKey.value.name;
    }
  }
}
