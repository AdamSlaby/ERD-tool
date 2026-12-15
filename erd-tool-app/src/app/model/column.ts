import { ForeignKey } from './foreign-key';
import { SqlGeneratorStrategy } from './sql-generator-strategy';

declare const mxCell: any;
declare const mxGeometry: any;

export class Column implements SqlGeneratorStrategy {
  public name: string;
  public type: string;
  public primaryKey: boolean;
  public foreignKey: ForeignKey;
  public notNull: boolean;
  public unique: boolean;

  public constructor(name: string) {
    this.name = name;
    this.type = 'INT';
    this.primaryKey = false;
    this.foreignKey = null;
    this.notNull = false;
    this.unique = false;
  }

  public getDefaultColumnCell() {
    const column = new mxCell(this, new mxGeometry(0, 0, 0, 30));

    column.setVertex(true);
    column.setConnectable(false);

    return column;
  }

  public generateSql(): string {
    let sql = '';

    sql += '\n\t' + this.name + ' ' + this.type;

    if (this.primaryKey) {
      sql += ' PRIMARY KEY';
    }

    if (this.unique) {
      sql += ' UNIQUE';
    }

    if (this.notNull) {
      sql += ' NOT NULL';
    }

    sql += ',';

    return sql;
  }

  public setFields(column: Column): void {
    this.name = column.name;
    this.type = column.type;
    this.primaryKey = column.primaryKey;
    this.foreignKey = column.foreignKey;
    this.notNull = column.notNull;
    this.unique = column.unique;
  }

  public clone(): Column {
    const col = new Column(this.name);

    col.type = this.type;
    col.primaryKey = this.primaryKey;
    col.foreignKey = this.foreignKey;
    col.notNull = this.notNull;
    col.unique = this.unique;

    return col;
  }

  private isPrimaryKey(): boolean {
    return this.primaryKey;
  }

  private isForeignKey(): boolean {
    return !this.foreignKey;
  }
}
