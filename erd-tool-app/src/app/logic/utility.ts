import type { CellValue, EdgeValue } from '../model/cell-value';
import type { Column } from '../model/column';
import type { ForeignKey } from '../model/foreign-key';
import type { Table } from '../model/table';

/** A foreign key constraint: table(column) references referencedTable(referencedColumn). */
export interface SqlRelation {
  table: string;
  column: string;
  referencedTable: string;
  referencedColumn: string;
  constraint: string;
}

export abstract class Utility {
  // mxgraph types cell.value as any. These accessors are the one place that says what a
  // cell holds; everything else reads values through them.
  public static valueOf(cell: mxCell): CellValue {
    return cell.value as CellValue;
  }

  public static tableOf(cell: mxCell): Table {
    return cell.value as Table;
  }

  public static columnOf(cell: mxCell): Column {
    return cell.value as Column;
  }

  public static edgeValueOf(cell: mxCell): EdgeValue {
    return cell.value as EdgeValue;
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

  public static isColumnClicked(
    cell: mxCell | null,
    graph: mxGraph,
    event: MouseEvent,
  ): cell is mxCell {
    if (
      cell != null &&
      !graph.getModel().isEdge(cell) &&
      !graph.isSwimlane(cell) &&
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
  // and STYLE_ENDARROW), as strings.
  private static arrowsOf(style: mxStyleMap): { startArrow: string; endArrow: string } {
    return { startArrow: style['startArrow'] as string, endArrow: style['endArrow'] as string };
  }
}
