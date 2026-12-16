import { Utility } from '../logic/utility';
import { SqlGeneratorStrategy } from './sql-generator-strategy';

export interface RelationCells {
    firstTable: mxCell;
    secondTable: mxCell;
    firstPrimaryKey: mxCell;
    secondPrimaryKey: mxCell;
}

export class Relation implements SqlGeneratorStrategy {
    private firstTable: mxCell;
    private secondTable: mxCell;
    private firstPrimaryKey: mxCell;
    private secondPrimaryKey: mxCell;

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
            referencedTable: Utility.tableOf(this.firstTable).name,
            referencedColumn: Utility.columnOf(this.firstPrimaryKey).name,
            constraint: (Date.now() - 10).toString(),
        });
        sql += Utility.getSqlRelation({
            table: this.getAdditionalTableName(),
            column: this.getAdditionalTableColumn(2),
            referencedTable: Utility.tableOf(this.secondTable).name,
            referencedColumn: Utility.columnOf(this.secondPrimaryKey).name,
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
            Utility.columnOf(this.firstPrimaryKey).type +
            ' NOT NULL,\n\t' +
            this.getAdditionalTableColumn(2) +
            ' ' +
            Utility.columnOf(this.secondPrimaryKey).type +
            ' NOT NULL,\n\t' +
            'PRIMARY KEY(' +
            this.getPrimaryKey() +
            ')\n);\n'
        );
    }

    private getAdditionalTableName(): string {
        return Utility.tableOf(this.firstTable).name + '_' + Utility.tableOf(this.secondTable).name;
    }

    private getPrimaryKey(): string {
        return (
            Utility.tableOf(this.firstTable).name +
            '_' +
            Utility.columnOf(this.firstPrimaryKey).name +
            ', ' +
            Utility.tableOf(this.secondTable).name +
            '_' +
            Utility.columnOf(this.secondPrimaryKey).name
        );
    }

    private getAdditionalTableColumn(columnNumber: number): string {
        if (columnNumber === 1) {
            return (
                Utility.tableOf(this.firstTable).name +
                '_' +
                Utility.columnOf(this.firstPrimaryKey).name
            );
        } else {
            return (
                Utility.tableOf(this.secondTable).name +
                '_' +
                Utility.columnOf(this.secondPrimaryKey).name
            );
        }
    }
}
