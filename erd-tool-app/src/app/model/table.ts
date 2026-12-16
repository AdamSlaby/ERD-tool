import { Utility } from '../logic/utility';
import { Column } from './column';

export class Table {
	public name: string;
	public parent: Table | null;
	public isAbstract: boolean;

	public constructor(name: string) {
		this.name = name;
		this.parent = null;
		this.isAbstract = false;
	}

	public setAbstract(): void {
		this.isAbstract = !this.isAbstract;
	}

	public getTableCell(): mxCell {
		const table = new mxCell(this, new mxGeometry(0, 0, 200, 30), 'table');

		table.setVertex(true);

		const columnObject = new Column('ColumnId');
		const column = columnObject.getDefaultColumnCell().clone();

		Utility.columnOf(column).primaryKey = true;
		table.insert(column);

		return table;
	}
}
