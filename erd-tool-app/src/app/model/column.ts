import { ForeignKey } from './foreign-key';

export class Column {
	public name: string;
	public type: string;
	public primaryKey: boolean;
	public foreignKey: ForeignKey | null;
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

	public getDefaultColumnCell(): mxCell {
		const column = new mxCell(this, new mxGeometry(0, 0, 0, 30));

		column.setVertex(true);
		column.setConnectable(false);

		return column;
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
}
