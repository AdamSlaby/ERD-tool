import { Utility } from '../logic/utility';
import { INHERITANCE } from '../model/cell-value';
import { Column } from '../model/column';
import { ForeignKey } from '../model/foreign-key';
import { Relation } from '../model/relation';
import { Table } from '../model/table';
import { NameValidator } from '../validator/name-validator';

export class Settings {
    private graph: mxGraph;
    private editor: mxEditor;

    public constructor(editor: mxEditor) {
        this.editor = editor;
        this.graph = editor.graph;
    }

    public setGeneralSettings(): void {
        this.graph.setConnectable(true);
        this.graph.setCellsDisconnectable(false);
        this.graph.setCellsCloneable(false);
        this.graph.allowDanglingEdges = false;
        this.graph.swimlaneNesting = false;
        this.editor.layoutSwimlanes = true;
    }

    public setCellProperties(): void {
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

    public setLogicForCellValueChanged(): void {
        // The value is a Column from the side form or the context menu, or a string from editing
        // a name in place on the canvas.
        this.graph.getModel().valueForCellChanged = (
            cell: mxCell,
            value: Column | string,
        ): Column | string => {
            if (typeof value !== 'string') {
                // The side form saved a whole column.
                const column = Utility.columnOf(cell);

                if (NameValidator.validate(value.name)) {
                    column.setFields(value);

                    return column;
                }

                return column;
            } else {
                // A table or column name edited in place on the canvas.
                const named = Utility.namedOf(cell);
                const oldName = named.name;

                if (value === '' || !NameValidator.validate(value)) {
                    named.name = oldName;
                } else {
                    named.name = value;
                }

                return oldName;
            }
        };
    }

    public setLayoutForSwimlane(): void {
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

    public setBehaviourOfRelationCreated(): void {
        const style = this.graph.stylesheet.getDefaultEdgeStyle();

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
            if (Utility.isManyToManyRelation(this.graph.stylesheet.getDefaultEdgeStyle())) {
                if (Utility.tableOf(source).isAbstract || Utility.tableOf(target).isAbstract) {
                    mxUtils.alert('Żadna z tabel nie może być abstrakcyjna');

                    return null;
                }

                const firstPrimaryKey = Utility.getTablePrimaryKey(this.graph, source);
                const secondPrimaryKey = Utility.getTablePrimaryKey(this.graph, target);

                if (firstPrimaryKey == null || secondPrimaryKey == null) {
                    mxUtils.alert('Obie tabele muszą mieć klucz główny');

                    return null;
                }

                edge.setStyle(style.toString());
                edge.value = new Relation({
                    firstTable: source,
                    secondTable: target,
                    firstPrimaryKey,
                    secondPrimaryKey,
                });

                return this.graph.addCell(edge, parent, index, source, target);
            } else if (Utility.isInheritanceRelation(this.graph.stylesheet.getDefaultEdgeStyle())) {
                // Walk up from the new parent: reaching the child would close a cycle.
                for (
                    let ancestor: Table | null = Utility.tableOf(target);
                    ancestor != null;
                    ancestor = ancestor.parent
                ) {
                    if (ancestor === Utility.tableOf(source)) {
                        mxUtils.alert('Relacja dziedziczenia nie może tworzyć cyklu');

                        return null;
                    }
                }

                Utility.tableOf(source).parent = Utility.tableOf(target);
                edge.value = INHERITANCE;
                edge.setStyle(style.toString());

                return this.graph.addCell(edge, parent, index, source, target);
            } else {
                if (Utility.tableOf(source).isAbstract || Utility.tableOf(target).isAbstract) {
                    mxUtils.alert('Żadna z tabel nie może być abstrakcyjna');

                    return null;
                }

                const primaryKey = Utility.getTablePrimaryKey(this.graph, target);

                if (primaryKey == null) {
                    mxUtils.alert('Docelowa tabela musi mieć klucz główny');

                    return null;
                }

                this.graph.getModel().beginUpdate();
                try {
                    const column1 = this.graph
                        .getModel()
                        .cloneCell(new Column('').getDefaultColumnCell());

                    const foreignKeyColumn = Utility.columnOf(column1);

                    foreignKeyColumn.name = Utility.columnOf(primaryKey).name + '_FK';
                    foreignKeyColumn.type = Utility.columnOf(primaryKey).type;
                    // One to one: each row of the target may be referenced by at most one row.
                    foreignKeyColumn.unique = Utility.isOneToOneRelation(style);
                    foreignKeyColumn.foreignKey = new ForeignKey({
                        referenceTable: target,
                        referenceColumn: primaryKey,
                        sourceTable: source,
                        column: column1,
                    });

                    edge.setStyle(style.toString());
                    this.graph.addCell(column1, source);
                    Utility.tableOf(source).addColumn(foreignKeyColumn);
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

    public setDeletedEdgeListener(): void {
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

                    Utility.tableOf(Utility.getTableCell(this.graph, terminal)).deleteColumn(
                        Utility.columnOf(terminal),
                    );
                    this.graph.getModel().remove(terminal);
                } else if (
                    this.graph.getModel().isEdge(cell) &&
                    Utility.edgeValueOf(cell) === INHERITANCE
                ) {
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

    public setValueForCell(): void {
        this.graph.convertValueToString = (cell): string | null => {
            const value = Utility.valueOf(cell);

            // Tables and columns have a name; relations and the inheritance marker do not.
            if (
                value != null &&
                typeof value === 'object' &&
                'name' in value &&
                value.name != null
            ) {
                return value.name;
            }

            return null;
        };
    }

    public setVisibleLabels(): void {
        this.graph.getLabel = (cell): string => {
            if (this.graph.isHtmlLabel(cell)) {
                const column = Utility.columnOf(cell);
                let label = '';

                if (column.primaryKey) {
                    label +=
                        '<img alt="primary key" src="assets/key.png" width="16" height="16" align="top">&nbsp;';
                }

                if (column.foreignKey) {
                    label +=
                        '<img alt="foreign key" src="assets/foreignKey.png" width="16" height="16" align="top">&nbsp;';
                }

                if (column.unique) {
                    label +=
                        '<img alt="unique" src="assets/unique.png" width="16" height="16" align="top">&nbsp;';
                }

                if (column.notNull) {
                    label +=
                        '<img alt="not null" src="assets/notNull.png" width="16" height="16" align="top">&nbsp;';
                }

                return (
                    label +
                    mxUtils.htmlEntities(column.name, false) +
                    ': typ ' +
                    mxUtils.htmlEntities(column.type, false)
                );
            }

            if (this.graph.isSwimlane(cell)) {
                return mxUtils.htmlEntities(Utility.tableOf(cell).name, false);
            }

            // Was mxGraph.prototype.getLabel.apply(this, arguments). In this arrow function
            // `this` is Settings and `arguments` (of setVisibleLabels) is empty, so mxGraph's
            // getLabel always returned '': relation edges have never shown a label.
            return '';
        };
    }

    public setCellHtmlLabel(): void {
        this.graph.isHtmlLabel = (cell): boolean => {
            return !this.graph.isSwimlane(cell) && !this.graph.getModel().isEdge(cell);
        };
    }
}
