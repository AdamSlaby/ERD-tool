import { Relations } from '../enums/relation.enum';
import { Utility } from '../logic/utility';
import { INHERITANCE } from '../model/cell-value';
import { Column } from '../model/column';
import { ForeignKey } from '../model/foreign-key';
import { Relation } from '../model/relation';
import { Table } from '../model/table';
import { Styles } from '../styles/vertex-styles';
import { type NameError, NameValidator } from '../validator/name-validator';

export class Settings {
	private graph: mxGraph;
	private editor: mxEditor;
	private relationType: () => Relations;

	/** `relationType` gives the kind of relation the user has chosen to draw next. */
	public constructor(editor: mxEditor, relationType: () => Relations) {
		this.editor = editor;
		this.graph = editor.graph;
		this.relationType = relationType;
	}

	/** Configures the graph for ERD editing: what can be edited, how cells are labelled, and how relations behave. */
	public install(): void {
		this.setGeneralSettings();
		this.setCellHtmlLabel();
		this.setCellProperties();
		this.setLogicForCellValueChanged();
		this.setValueForCell();
		this.setVisibleLabels();
		this.setLayoutForSwimlane();
		this.setBehaviourOfRelationCreated();
		this.setDeletedEdgeListener();
	}

	private setGeneralSettings(): void {
		this.graph.setConnectable(true);
		this.graph.setCellsDisconnectable(false);
		this.graph.setCellsCloneable(false);
		this.graph.allowDanglingEdges = false;
		this.graph.swimlaneNesting = false;
		this.editor.layoutSwimlanes = true;
	}

	private setCellProperties(): void {
		this.graph.isCellResizable = (cell): boolean => {
			return this.graph.isSwimlane(cell);
		};

		this.graph.isCellMovable = (cell): boolean => {
			return this.graph.isSwimlane(cell);
		};

		this.graph.isCellEditable = (cell): boolean => {
			return !this.graph.getModel().isEdge(cell);
		};
	}

	private setLogicForCellValueChanged(): void {
		// The value is a Column from the side form or the context menu, or a string from editing
		// a name in place on the canvas.
		this.graph.getModel().valueForCellChanged = (cell: mxCell, value: Column | string): Column | string => {
			if (typeof value !== 'string') {
				const column = Utility.columnOf(cell);

				if (NameValidator.validate(value.name)) {
					column.setFields(value);

					return column;
				}

				return column;
			} else {
				const named = Utility.namedOf(cell);
				const oldName = named.name;
				const error = NameValidator.errorOf(value);

				if (error === null) {
					named.name = value;
				} else {
					mxUtils.alert(Settings.messageFor(error, named));
				}

				return oldName;
			}
		};
	}

	private static messageFor(error: NameError, named: Table | Column): string {
		if (error === 'required') {
			return named instanceof Table
				? NameValidator.MESSAGES.requiredTable
				: NameValidator.MESSAGES.requiredColumn;
		}

		return NameValidator.MESSAGES[error];
	}

	private setLayoutForSwimlane(): void {
		this.editor.createSwimlaneLayout = (): mxStackLayout => {
			const layout = new mxStackLayout(this.graph, false);

			layout.fill = true;
			layout.resizeParent = true;

			layout.isVertexMovable = (): boolean => {
				return true;
			};

			return layout;
		};
	}

	private setBehaviourOfRelationCreated(): void {
		// Overrides mxGraph.addEdge(edge, parent, source, target, index), whose signature mxgraph
		// defines. mxConnectionHandler always passes a source and a target, which the typings
		// mark optional.
		/* eslint-disable @typescript-eslint/max-params */
		this.graph.addEdge = (
			edge: mxCell,
			parent: mxCell,
			source: mxCell,
			target: mxCell,
			index: number,
		): mxCell | null => {
			const kind = this.relationType();

			edge.setStyle(Styles.edgeStyleName(kind));

			if (kind === Relations.MANY_TO_MANY) {
				if (Utility.tableOf(source).isAbstract || Utility.tableOf(target).isAbstract) {
					mxUtils.alert($localize`:@@relation.noAbstractTable:Żadna z tabel nie może być abstrakcyjna`);

					return null;
				}

				const keyCounts = [source, target].map(
					(table) => Utility.getTablePrimaryKeys(this.graph, table).length,
				);

				if (keyCounts.includes(0)) {
					mxUtils.alert($localize`:@@relation.bothNeedPrimaryKey:Obie tabele muszą mieć klucz główny`);

					return null;
				}

				if (keyCounts.some((count) => count > 1)) {
					mxUtils.alert(
						$localize`:@@relation.noCompositeKey:Żadna z tabel nie może mieć złożonego klucza głównego`,
					);

					return null;
				}

				edge.value = new Relation({ firstTable: source, secondTable: target });

				return this.graph.addCell(edge, parent, index, source, target);
			} else if (kind === Relations.INHERITANCE) {
				// Walk up from the new parent: reaching the child would close a cycle.
				for (
					let ancestor: Table | null = Utility.tableOf(target);
					ancestor != null;
					ancestor = ancestor.parent
				) {
					if (ancestor === Utility.tableOf(source)) {
						mxUtils.alert(
							$localize`:@@relation.inheritanceCycle:Relacja dziedziczenia nie może tworzyć cyklu`,
						);

						return null;
					}
				}

				Utility.tableOf(source).parent = Utility.tableOf(target);
				edge.value = INHERITANCE;

				return this.graph.addCell(edge, parent, index, source, target);
			} else {
				if (Utility.tableOf(source).isAbstract || Utility.tableOf(target).isAbstract) {
					mxUtils.alert($localize`:@@relation.noAbstractTable:Żadna z tabel nie może być abstrakcyjna`);

					return null;
				}

				const [primaryKey, ...otherKeys] = Utility.getTablePrimaryKeys(this.graph, target);

				if (primaryKey === undefined) {
					mxUtils.alert($localize`:@@relation.targetNeedsPrimaryKey:Docelowa tabela musi mieć klucz główny`);

					return null;
				}

				if (otherKeys.length > 0) {
					mxUtils.alert(
						$localize`:@@relation.targetNoCompositeKey:Docelowa tabela nie może mieć złożonego klucza głównego`,
					);

					return null;
				}

				this.graph.getModel().beginUpdate();
				try {
					const column1 = this.graph.getModel().cloneCell(new Column('').getDefaultColumnCell());

					const foreignKeyColumn = Utility.columnOf(column1);

					foreignKeyColumn.name = Utility.columnOf(primaryKey).name + '_FK';
					foreignKeyColumn.type = Utility.columnOf(primaryKey).type;
					// One to one: each row of the target may be referenced by at most one row.
					foreignKeyColumn.unique = kind === Relations.ONE_TO_ONE;
					foreignKeyColumn.foreignKey = new ForeignKey({
						referenceTable: target,
						referenceColumn: primaryKey,
						column: column1,
					});

					this.graph.addCell(column1, source);
					source = column1;
					target = primaryKey;

					return this.graph.addCell(edge, parent, index, source, target);
				} finally {
					this.graph.getModel().endUpdate();
				}
			}

			return null;
		};
		/* eslint-enable @typescript-eslint/max-params */
	}

	private setDeletedEdgeListener(): void {
		this.graph.addListener(mxEvent.REMOVE_CELLS, (_sender: unknown, evt: mxEventObject) => {
			// mxEventObject.getProperty returns any; mxGraph.removeCells documents 'cells'.
			const removed: unknown = evt.getProperty('cells');
			const cells: unknown[] = Array.isArray(removed) ? removed : [];

			for (const cell of cells) {
				if (!(cell instanceof mxCell)) {
					continue;
				}

				if (this.graph.getModel().isEdge(cell) && !Utility.edgeValueOf(cell)) {
					const terminal = this.graph.getModel().getTerminal(cell, true);

					// The foreign key column was removed along with its relation (for example by
					// "Usuń kolumnę"): nothing is left to clean up.
					if (!this.graph.getModel().contains(terminal)) {
						continue;
					}

					this.graph.getModel().remove(terminal);
				} else if (this.graph.getModel().isEdge(cell) && Utility.edgeValueOf(cell) === INHERITANCE) {
					// The child stops inheriting, whether the relation or either table was removed.
					const child = this.graph.getModel().getTerminal(cell, true);
					const parent = this.graph.getModel().getTerminal(cell, false);

					if (Utility.tableOf(child).parent === Utility.tableOf(parent)) {
						Utility.tableOf(child).parent = null;
					}
				}
			}
		});
	}

	private setValueForCell(): void {
		this.graph.convertValueToString = (cell): string | null => {
			const value = Utility.valueOf(cell);

			// Tables and columns have a name; relations and the inheritance marker do not.
			if (value != null && typeof value === 'object' && 'name' in value && value.name != null) {
				return value.name;
			}

			return null;
		};
	}

	private setVisibleLabels(): void {
		this.graph.getLabel = (cell): string => {
			if (this.graph.isHtmlLabel(cell)) {
				const column = Utility.columnOf(cell);
				let label = '';

				if (column.primaryKey) {
					label += '<img alt="primary key" src="assets/key.png" width="16" height="16" align="top">&nbsp;';
				}

				if (column.foreignKey) {
					label +=
						'<img alt="foreign key" src="assets/foreignKey.png" width="16" height="16" align="top">&nbsp;';
				}

				if (column.unique) {
					label += '<img alt="unique" src="assets/unique.png" width="16" height="16" align="top">&nbsp;';
				}

				if (column.notNull) {
					label += '<img alt="not null" src="assets/notNull.png" width="16" height="16" align="top">&nbsp;';
				}

				return (
					label +
					mxUtils.htmlEntities(column.name, false) +
					': ' +
					$localize`:@@canvas.columnType:typ` +
					' ' +
					mxUtils.htmlEntities(column.type, false)
				);
			}

			if (this.graph.isSwimlane(cell)) {
				return mxUtils.htmlEntities(Utility.tableOf(cell).name, false);
			}

			// Edges (relations) show no label.
			return '';
		};
	}

	private setCellHtmlLabel(): void {
		this.graph.isHtmlLabel = (cell): boolean => {
			return !this.graph.isSwimlane(cell) && !this.graph.getModel().isEdge(cell);
		};
	}
}
