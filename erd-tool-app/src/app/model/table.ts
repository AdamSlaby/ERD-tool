import { Column } from './column';
import { SqlGeneratorStrategy } from './sql-generator-strategy';

declare const mxUtils: any;
declare const mxCell: any;
declare const mxGeometry: any;

export class Table implements SqlGeneratorStrategy {
  public name: string;
  public columns: Column[];
  public parent: Table;
  public isAbstract: boolean;

  public constructor(name: string) {
    this.name = name;
    this.columns = [];
    this.parent = null;
    this.isAbstract = false;
  }

  public addColumn(column: Column) {
    this.columns.push(column);
  }

  public deleteColumn(column: Column) {
    this.columns = this.columns.filter((col) => col !== column);
  }

  public setAbstract() {
    this.isAbstract = !this.isAbstract;

    if (this.isAbstract) {
      this.columns = this.columns.filter((col) => col.primaryKey !== true);
    }
  }

  public getTableCell() {
    const table = new mxCell(this, new mxGeometry(0, 0, 200, 30), 'table');

    table.setVertex(true);

    const columnObject = new Column('ColumnId');
    const column = columnObject.getDefaultColumnCell().clone();

    column.value.primaryKey = true;
    table.insert(column);
    this.addColumn(column.value);

    return table;
  }

  public generateSql(isInherited?: boolean): string {
    let sql = '';

    this.columns.forEach((column) => {
      if (!(column.primaryKey && isInherited)) {
        sql += column.generateSql();
      }
    });

    if (this.parent) {
      sql += this.parent.generateSql(true);
    }

    return sql;
  }

  public clone() {
    return mxUtils.clone(this);
  }

  private deleteAllColumns() {
    this.columns = [];
  }
}
