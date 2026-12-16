import { NgClass } from '@angular/common';
import {
    AfterViewInit,
    Component,
    computed,
    ElementRef,
    inject,
    signal,
    TemplateRef,
    viewChild,
} from '@angular/core';
import {
    disabled,
    form,
    FormField,
    FormRoot,
    maxLength,
    pattern,
    required,
    validate,
} from '@angular/forms/signals';
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome';
import { faProjectDiagram, faTable } from '@fortawesome/free-solid-svg-icons';
import { AccordionModule } from 'ngx-bootstrap/accordion';
import { BsDropdownModule } from 'ngx-bootstrap/dropdown';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { TooltipModule } from 'ngx-bootstrap/tooltip';

import { Relations } from './enums/relation.enum';
import { Utility } from './logic/utility';
import { ContextMenu } from './menu/context-menu';
import { Column } from './model/column';
import { ColumnType } from './model/column-type';
import { Relation } from './model/relation';
import { Table } from './model/table';
import { Settings } from './settings/settings';
import { ArrowStyle } from './styles/arrow-style';
import { Styles } from './styles/vertex-styles';
import { NameValidator } from './validator/name-validator';

interface ColumnSelection {
    cell: mxCell;
    tableName: string;
    column: Column;
}

/** What the side form edits: plain data, because Signal Forms copy the model on every change. */
interface ColumnFormModel {
    name: string;
    type: string;
    primaryKey: boolean;
    unique: boolean;
    notNull: boolean;
}

@Component({
    selector: 'app-root',
    imports: [
        NgClass,
        FontAwesomeModule,
        AccordionModule,
        BsDropdownModule,
        TooltipModule,
        FormField,
        FormRoot,
    ],
    templateUrl: './app.component.html',
    styleUrls: ['./app.component.css'],
})
export class AppComponent implements AfterViewInit {
    protected faTable = faTable;
    protected faProjectDiagram = faProjectDiagram;
    private editor = new mxEditor();
    protected columnTypes = ColumnType.getAllColumnTypes().sort();
    // The column being edited in the side form; the form is shown while it is set.
    protected readonly selection = signal<ColumnSelection | null>(null);
    protected readonly isColumnClicked = computed(() => this.selection() !== null);
    protected modalRef: BsModalRef | null = null;
    protected readonly columnModel = signal<ColumnFormModel>({
        name: '',
        type: 'INT',
        primaryKey: false,
        unique: false,
        notNull: false,
    });
    // Messages show only after a save was tried, not while typing.
    protected readonly submitted = signal(false);
    protected readonly columnForm = form(
        this.columnModel,
        (column) => {
            required(column.name);
            maxLength(column.name, 63);
            pattern(column.name, /^[0-9a-zA-Z$_]+$/);
            validate(column.name, ({ value }) =>
                NameValidator.isNameReserved(value()) ? { kind: 'reservedWord' } : undefined,
            );
            disabled(column.unique, { when: ({ valueOf }) => valueOf(column.primaryKey) });
            disabled(column.notNull, { when: ({ valueOf }) => valueOf(column.primaryKey) });
        },
        {
            submission: {
                action: async (): Promise<void> => {
                    this.saveColumn();
                },
                onInvalid: (): void => {
                    this.submitted.set(true);
                },
            },
        },
    );
    protected readonly showNameErrors = computed(
        () => this.submitted() && this.columnForm.name().invalid(),
    );
    protected readonly nameErrors = computed(() => {
        const kinds = new Set(
            this.columnForm
                .name()
                .errors()
                .map((error) => error.kind),
        );

        return {
            required: kinds.has('required'),
            reservedWord: kinds.has('reservedWord'),
            maxLength: kinds.has('maxLength'),
            pattern: kinds.has('pattern'),
        };
    });
    private readonly graph = this.editor.graph;
    private readonly model = this.graph.getModel();
    protected readonly sqlCode = signal('');
    protected relation = Relations;
    // The relation type the next relation is drawn with; ngAfterViewInit sets its edge style.
    protected readonly relationType = signal(Relations.ONE_TO_ONE);

    private readonly modalService = inject(BsModalService);

    private readonly graphContainer =
        viewChild.required<ElementRef<HTMLDivElement>>('graphContainer');

    public ngAfterViewInit(): void {
        this.editor.setGraphContainer(this.graphContainer().nativeElement);

        const settings = new Settings(this.editor);

        settings.setGeneralSettings();
        settings.setCellHtmlLabel();
        settings.setCellProperties();
        settings.setLogicForCellValueChanged();
        settings.setValueForCell();
        settings.setVisibleLabels();
        settings.setLayoutForSwimlane();
        settings.setBehaviourOfRelationCreated();
        settings.setDeletedEdgeListener();
        this.addSideFormListener();

        this.graph.getStylesheet().putDefaultVertexStyle(Styles.getColumnStyle());
        this.graph.getStylesheet().putCellStyle('table', Styles.getTableStyle());
        ArrowStyle.addOneToManyArrow();
        Styles.setOneToOneEdgeStyle(this.graph);

        const menu = new ContextMenu(this.graph);

        menu.defineContextMenu();

        window.addEventListener(
            'contextmenu',
            (evt) => {
                evt.preventDefault();
            },
            false,
        );
    }

    protected addTableToGraph(): void {
        this.graph.stopEditing(false);

        const parent = this.graph.getDefaultParent();
        const table = new Table('Entity');
        const entity = table.getTableCell();

        this.model.beginUpdate();
        try {
            this.graph.addCell(entity, parent);
            entity.geometry.alternateBounds = new mxRectangle(
                0,
                0,
                entity.geometry.width,
                entity.geometry.height,
            );
        } finally {
            this.model.endUpdate();
        }
    }

    protected changeRelationType(relation: Relations): void {
        // Choosing the type that is already chosen changes nothing.
        if (this.relationType() === relation) {
            return;
        }

        this.relationType.set(relation);

        switch (relation) {
            case Relations.ONE_TO_ONE:
                Styles.setOneToOneEdgeStyle(this.graph);
                break;
            case Relations.ONE_TO_MANY:
                Styles.setOneToManyEdgeStyle(this.graph);
                break;
            case Relations.MANY_TO_MANY:
                Styles.setManyToManyEdgeStyle(this.graph);
                break;
            case Relations.INHERITANCE:
                Styles.setInheritanceEdgeStyle(this.graph);
        }
    }

    protected openModal(template: TemplateRef<unknown>): void {
        this.sqlCode.set('');

        if (this.isErdValid()) {
            this.sqlCode.set(this.generateSql());
            this.modalRef = this.modalService.show(template, { class: 'modal-lg' });
        } else {
            alert(
                'Nazwy tabel muszą być unikalne oraz nazwy kolumn w danej tabeli muszą być unikalne',
            );
            console.error(
                'Nazwy tabel muszą być unikalne oraz nazwy kolumn w danej tabeli muszą być unikalne',
            );
        }
    }

    private addSideFormListener(): void {
        this.graph.addListener(mxEvent.CLICK, (_sender: unknown, evt: mxEventObject) => {
            // mxEventObject.getProperty returns any; isColumnClicked checks what these are.
            const cell: unknown = evt.getProperty('cell');
            const event: unknown = evt.getProperty('event');

            if (Utility.isColumnClicked(cell, this.graph, event)) {
                const table = Utility.getTableCell(this.graph, cell);

                const column = Utility.columnOf(cell).clone();

                this.selection.set({ cell, tableName: Utility.tableOf(table).name, column });
                this.columnModel.set({
                    name: column.name,
                    type: column.type,
                    primaryKey: column.primaryKey,
                    unique: column.unique,
                    notNull: column.notNull,
                });
                this.submitted.set(false);
            } else {
                this.selection.set(null);
            }

            evt.consume();
        });
    }

    private generateSql(): string {
        const parent = this.graph.getDefaultParent();
        const childCount = this.model.getChildCount(parent);
        let sql = '';
        let relations = '';

        for (let i = 0; i < childCount; i++) {
            const child = this.model.getChildAt(parent, i);

            if (!this.model.isEdge(child) && !Utility.tableOf(child).isAbstract) {
                const table = Utility.tableOf(child);

                sql += '\nCREATE TABLE IF NOT EXISTS ' + table.name + ' (';
                sql += table.generateSql();
                table.columns.forEach((column) => {
                    if (column.foreignKey) {
                        relations += column.foreignKey.generateSql();
                    }
                });
                sql = sql.slice(0, -1);
                sql += '\n);';
                sql += '\n';
            } else if (this.model.isEdge(child)) {
                const edgeValue = Utility.edgeValueOf(child);

                if (edgeValue instanceof Relation) {
                    sql += edgeValue.generateSql();
                }
            }
        }

        sql += relations;

        return sql;
    }

    private isErdValid(): boolean {
        const parent = this.graph.getDefaultParent();
        const childCount = this.model.getChildCount(parent);
        const tableNames = new Set<string>();

        for (let i = 0; i < childCount; i++) {
            const child = this.model.getChildAt(parent, i);

            if (!this.model.isEdge(child)) {
                if (!tableNames.has(Utility.tableOf(child).name)) {
                    tableNames.add(Utility.tableOf(child).name);
                } else {
                    return false;
                }

                if (!this.hasUniqueColumnNames(child)) {
                    return false;
                }
            }
        }

        return true;
    }

    private hasUniqueColumnNames(table: mxCell): boolean {
        const columnNames = new Set<string>();
        const columnCount = this.model.getChildCount(table);

        for (let j = 0; j < columnCount; j++) {
            const column = Utility.columnOf(this.model.getChildAt(table, j));

            if (!columnNames.has(column.name)) {
                columnNames.add(column.name);
            } else {
                return false;
            }
        }

        return true;
    }

    private saveColumn(): void {
        const selection = this.selection();

        // The form that saves is only shown while a column is selected.
        if (selection === null) {
            return;
        }

        const { cell, column } = selection;
        const values = this.columnModel();

        column.name = values.name;
        column.type = values.type;
        column.primaryKey = values.primaryKey;
        column.unique = values.unique;
        column.notNull = values.notNull;

        if (column.primaryKey) {
            column.notNull = false;
            column.unique = false;
        }

        this.graph.getModel().setValue(cell, column);
        this.selection.set(null);
    }
}
