import { INHERITANCE, type CellValue, type EdgeValue } from '../model/cell-value';
import { Column } from '../model/column';
import type { ForeignKey } from '../model/foreign-key';
import { Relation } from '../model/relation';
import { Table } from '../model/table';

/** A foreign key constraint: table(column) references referencedTable(referencedColumn). */
export interface SqlRelation {
    table: string;
    column: string;
    referencedTable: string;
    referencedColumn: string;
    constraint: string;
}

export abstract class Utility {
    // mxgraph types cell.value as any. These accessors are the one place that reads it: they
    // check what the cell holds, and everything else reads values through them.
    public static valueOf(cell: mxCell): CellValue {
        const value: unknown = cell.value;

        if (
            value instanceof Table ||
            value instanceof Column ||
            value instanceof Relation ||
            value === INHERITANCE
        ) {
            return value;
        }

        // A foreign key edge holds nothing ('' or undefined, depending on how mxgraph made it).
        return null;
    }

    public static tableOf(cell: mxCell): Table {
        const value = Utility.valueOf(cell);

        if (!(value instanceof Table)) {
            throw new Error('The cell does not hold a table');
        }

        return value;
    }

    public static columnOf(cell: mxCell): Column {
        const value = Utility.valueOf(cell);

        if (!(value instanceof Column)) {
            throw new Error('The cell does not hold a column');
        }

        return value;
    }

    /** A table or a column: the cells whose name can be edited in place. */
    public static namedOf(cell: mxCell): Table | Column {
        const value = Utility.valueOf(cell);

        if (!(value instanceof Table || value instanceof Column)) {
            throw new Error('The cell holds neither a table nor a column');
        }

        return value;
    }

    public static edgeValueOf(cell: mxCell): EdgeValue {
        const value = Utility.valueOf(cell);

        if (value instanceof Table || value instanceof Column) {
            throw new Error('The cell is not an edge');
        }

        return value;
    }

    /** The foreign key of a foreign key column; only call it for such a column. */
    public static foreignKeyOf(cell: mxCell): ForeignKey {
        const foreignKey = Utility.columnOf(cell).foreignKey;

        if (foreignKey === null) {
            throw new Error('The cell is not a foreign key column');
        }

        return foreignKey;
    }

    public static getTableCell(graph: mxGraph, cell: mxCell): mxCell {
        if (graph.isSwimlane(cell)) {
            return cell;
        } else {
            return cell.getParent();
        }
    }

    public static isManyToManyRelation(style: mxStyleMap): boolean {
        const { startArrow, endArrow } = Utility.arrowsOf(style);

        if (startArrow.includes('oneToMany') && endArrow.includes('oneToMany')) {
            return true;
        }

        return false;
    }

    public static isOneToOneRelation(style: mxStyleMap): boolean {
        const { startArrow, endArrow } = Utility.arrowsOf(style);

        return startArrow.includes('none') && endArrow.includes('none');
    }

    public static isInheritanceRelation(style: mxStyleMap): boolean {
        const { startArrow, endArrow } = Utility.arrowsOf(style);

        if (startArrow.includes('none') && endArrow.includes('block')) {
            return true;
        }

        return false;
    }

    public static isColumnClicked(cell: unknown, graph: mxGraph, event: unknown): cell is mxCell {
        if (
            cell instanceof mxCell &&
            !graph.getModel().isEdge(cell) &&
            !graph.isSwimlane(cell) &&
            event instanceof MouseEvent &&
            mxEvent.isLeftMouseButton(event) &&
            !Utility.columnOf(cell).foreignKey
        ) {
            return true;
        }

        return false;
    }

    public static getReferenceKeys(cell: mxCell, graph: mxGraph): mxCell[] {
        const referenceColumns: mxCell[] = [];
        const table = Utility.foreignKeyOf(cell).referenceTable;
        const childCount = graph.getModel().getChildCount(table);

        for (let i = 0; i < childCount; i++) {
            const column = graph.getModel().getChildAt(table, i);

            if (Utility.columnOf(column).primaryKey || Utility.columnOf(column).unique) {
                referenceColumns.push(column);
            }
        }

        return referenceColumns;
    }

    public static getTablePrimaryKey(graph: mxGraph, table: mxCell): mxCell | null {
        const childCount = graph.getModel().getChildCount(table);

        for (let i = 0; i < childCount; i++) {
            const child = graph.getModel().getChildAt(table, i);

            if (Utility.columnOf(child).primaryKey) {
                return child;
            }
        }

        return null;
    }

    public static getSqlRelation(relation: SqlRelation): string {
        return (
            'ALTER TABLE ' +
            relation.table +
            ' ADD CONSTRAINT ' +
            relation.constraint +
            '_ID' +
            ' FOREIGN KEY' +
            ' (' +
            relation.column +
            ')' +
            ' REFERENCES ' +
            relation.referencedTable +
            '(' +
            relation.referencedColumn +
            ');\n\n'
        );
    }

    // The edge styles set by Styles always name both arrows (mxConstants.STYLE_STARTARROW
    // and STYLE_ENDARROW).
    private static arrowsOf(style: mxStyleMap): { startArrow: string; endArrow: string } {
        const startArrow: unknown = style['startArrow'];
        const endArrow: unknown = style['endArrow'];

        if (typeof startArrow !== 'string' || typeof endArrow !== 'string') {
            throw new Error('The edge style does not name both arrows');
        }

        return { startArrow, endArrow };
    }
}
