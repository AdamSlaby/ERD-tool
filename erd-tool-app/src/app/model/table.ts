import { Utility } from '../logic/utility';
import { Column } from './column';
import { SqlGeneratorStrategy } from './sql-generator-strategy';

export class Table implements SqlGeneratorStrategy {
    public name: string;
    public columns: Column[];
    public parent: Table | null;
    public isAbstract: boolean;

    public constructor(name: string) {
        this.name = name;
        this.columns = [];
        this.parent = null;
        this.isAbstract = false;
    }

    public addColumn(column: Column): void {
        this.columns.push(column);
    }

    public deleteColumn(column: Column): void {
        this.columns = this.columns.filter((col) => col !== column);
    }

    public setAbstract(): void {
        this.isAbstract = !this.isAbstract;

        if (this.isAbstract) {
            this.columns = this.columns.filter((col) => col.primaryKey !== true);
        }
    }

    public getTableCell(): mxCell {
        const table = new mxCell(this, new mxGeometry(0, 0, 200, 30), 'table');

        table.setVertex(true);

        const columnObject = new Column('ColumnId');
        const column = columnObject.getDefaultColumnCell().clone();

        Utility.columnOf(column).primaryKey = true;
        table.insert(column);
        this.addColumn(Utility.columnOf(column));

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

    public clone(): Table {
        const copy: unknown = mxUtils.clone(this);

        if (!(copy instanceof Table)) {
            throw new Error('mxUtils.clone did not copy the table');
        }

        return copy;
    }
}
