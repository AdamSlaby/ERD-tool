import { CellType } from '../enums/cell-type.enum';
import { Type } from '../enums/type.enum';
import { Utility } from '../logic/utility';
import { INHERITANCE } from '../model/cell-value';
import { Column } from '../model/column';

/** The labels of the context menu items. */
const LABELS = {
	deleteTable: $localize`:@@menu.deleteTable:Usuń tabelę`,
	addColumn: $localize`:@@menu.addColumn:Dodaj kolumnę`,
	setAbstract: $localize`:@@menu.setAbstract:Ustaw abstrakcję`,
	deleteColumn: $localize`:@@menu.deleteColumn:Usuń kolumnę`,
	primaryKey: $localize`:@@menu.primaryKey:Primary key`,
	unique: $localize`:@@menu.unique:Unique`,
	notNull: $localize`:@@menu.notNull:Not null`,
	referenceColumn: $localize`:@@menu.referenceColumn:Kolumna odniesienia`,
	deleteRelation: $localize`:@@menu.deleteRelation:Usuń relację`,
};

export class ContextMenu {
	private graph: mxGraph;

	public constructor(graph: mxGraph) {
		this.graph = graph;
	}

	public defineContextMenu(): void {
		this.graph.popupMenuHandler.factoryMethod = (menu, cell): void => {
			if (cell != null) {
				switch (this.getCellType(cell)) {
					case CellType.TABLE: {
						this.defineTableMenu(menu, cell);
						break;
					}
					case CellType.COLUMN: {
						this.defineColumnMenu(menu, cell);
						break;
					}
					case CellType.FOREIGN_KEY: {
						this.defineForeignKeyMenu(menu, cell);
						break;
					}
					case CellType.RELATION: {
						this.defineRelationMenu(menu, cell);
					}
				}
			}
		};
	}

	private defineTableMenu(menu: mxPopupMenu, cell: mxCell): void {
		menu.addItem(LABELS.deleteTable, 'assets/delete.png', () => this.deleteCell(cell));
		menu.addItem(LABELS.addColumn, 'assets/add.png', () => this.addNewColumn(cell));

		if (this.checkInheritanceRelation(cell)) {
			menu.addItem(LABELS.setAbstract, this.setPropertyIcon(Utility.tableOf(cell).isAbstract), () =>
				this.setAbstract(cell),
			);
		}
	}

	private defineColumnMenu(menu: mxPopupMenu, cell: mxCell): void {
		const column = Utility.columnOf(cell);

		menu.addItem(LABELS.addColumn, 'assets/add.png', () => this.addNewColumn(cell));
		menu.addItem(LABELS.deleteColumn, 'assets/delete.png', () => this.deleteCell(cell));
		menu.addItem(LABELS.primaryKey, this.setPropertyIcon(column.primaryKey), () =>
			this.changeColumnType(cell, Type.PRIMARY_KEY),
		);

		if (!column.primaryKey) {
			menu.addItem(LABELS.unique, this.setPropertyIcon(column.unique), () =>
				this.changeColumnType(cell, Type.UNIQUE),
			);
			menu.addItem(LABELS.notNull, this.setPropertyIcon(column.notNull), () =>
				this.changeColumnType(cell, Type.NOT_NULL),
			);
		}
	}

	private defineForeignKeyMenu(menu: mxPopupMenu, cell: mxCell): void {
		menu.addItem(LABELS.addColumn, 'assets/add.png', () => this.addNewColumn(cell));
		menu.addItem(LABELS.deleteColumn, 'assets/delete.png', () => this.deleteCell(cell));

		const referenceColumns = Utility.getReferenceKeys(cell, this.graph);

		if (referenceColumns.length > 1) {
			menu.addSeparator();

			const referenceColumnSubmenu = menu.addItem(LABELS.referenceColumn);

			for (const column of referenceColumns) {
				menu.addItem(
					Utility.columnOf(column).name,
					this.setReferenceColumnIcon(cell, column),
					() => this.changeReferenceColumn(cell, column),
					referenceColumnSubmenu,
				);
			}
		}
	}

	private defineRelationMenu(menu: mxPopupMenu, cell: mxCell): void {
		menu.addItem(LABELS.deleteRelation, 'assets/delete.png', () => this.deleteCell(cell));
	}

	private deleteCell(cell: mxCell): void {
		this.graph.removeCells([cell]);
	}

	private changeColumnType(cell: mxCell, type: Type): void {
		const value = Utility.columnOf(cell);

		switch (type) {
			case Type.NOT_NULL:
				value.notNull = !value.notNull;
				break;
			case Type.PRIMARY_KEY: {
				value.primaryKey = !value.primaryKey;
				value.notNull = false;
				value.unique = false;
				break;
			}
			case Type.UNIQUE:
				value.unique = !value.unique;
		}
		this.graph.getModel().setValue(cell, value);
	}

	private addNewColumn(cell: mxCell): void {
		const parent = Utility.getTableCell(this.graph, cell);
		const columnObject = new Column('ColumnName');

		columnObject.type = 'VARCHAR(255)';

		const column = columnObject.getDefaultColumnCell();

		this.graph.getModel().beginUpdate();
		try {
			this.graph.addCell(column, parent);
		} finally {
			this.graph.getModel().endUpdate();
		}
	}

	private changeReferenceColumn(cell: mxCell, referenceColumn: mxCell): void {
		this.graph.getModel().beginUpdate();
		try {
			const column = Utility.columnOf(cell);

			Utility.foreignKeyOf(cell).referenceColumn = referenceColumn;
			column.type = Utility.columnOf(referenceColumn).type;
			column.name = Utility.columnOf(referenceColumn).name + '_FK';

			const connections = this.graph.getModel().getConnections(cell);

			this.graph.getModel().setTerminals(connections[0], cell, referenceColumn);
			this.graph.getModel().setValue(cell, column);
		} finally {
			this.graph.getModel().endUpdate();
		}
	}

	private setPropertyIcon(property: boolean): string {
		if (property) {
			return 'assets/correct.png';
		} else {
			return 'assets/wrong.png';
		}
	}

	private setReferenceColumnIcon(cell: mxCell, column: mxCell): string {
		if (Utility.foreignKeyOf(cell).referenceColumn === column) {
			return 'assets/correct.png';
		} else {
			return 'assets/wrong.png';
		}
	}

	private getCellType(cell: mxCell): CellType {
		if (!this.graph.isSwimlane(cell) && !this.graph.getModel().isEdge(cell) && !Utility.columnOf(cell).foreignKey) {
			return CellType.COLUMN;
		}

		if (!this.graph.isSwimlane(cell) && !this.graph.getModel().isEdge(cell) && Utility.columnOf(cell).foreignKey) {
			return CellType.FOREIGN_KEY;
		}

		if (this.graph.getModel().isEdge(cell)) {
			return CellType.RELATION;
		}

		return CellType.TABLE;
	}

	private setAbstract(cell: mxCell): void {
		Utility.tableOf(cell).setAbstract();

		const [primaryKey] = Utility.getTablePrimaryKeys(this.graph, cell);

		// A table made concrete again has no primary key left to remove.
		if (primaryKey !== undefined) {
			this.graph.removeCells([primaryKey]);
		}
	}

	private checkInheritanceRelation(cell: mxCell): boolean {
		const connections = this.graph.getModel().getConnections(cell);
		let hasInheritance = false;

		connections.forEach((con) => {
			if (Utility.edgeValueOf(con) === INHERITANCE) {
				hasInheritance = true;
			}
		});

		return hasInheritance;
	}
}
