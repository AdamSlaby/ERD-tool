import { NgClass } from '@angular/common';
import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  signal,
  TemplateRef,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome';
import { faProjectDiagram, faTable } from '@fortawesome/free-solid-svg-icons';
import { AccordionModule } from 'ngx-bootstrap/accordion';
import { ButtonsModule } from 'ngx-bootstrap/buttons';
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
import { NameValidatorDirectiveDirective } from './validator/name-validator-directive.directive';

interface ColumnSelection {
  cell: mxCell;
  tableName: string;
  column: Column;
}

@Component({
  selector: 'app-root',
  imports: [
    NgClass,
    FormsModule,
    FontAwesomeModule,
    AccordionModule,
    ButtonsModule,
    BsDropdownModule,
    TooltipModule,
    NameValidatorDirectiveDirective,
  ],
  // Angular 22 makes OnPush the default. This component changes its fields from mxgraph
  // callbacks (addSideFormListener), so it must be checked on every pass, as in Angular 11.
  // eslint-disable-next-line @angular-eslint/prefer-on-push-component-change-detection -- mxgraph callbacks change plain fields; needed until the state is in signals
  changeDetection: ChangeDetectionStrategy.Eager,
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
  private readonly graph = this.editor.graph;
  private readonly model = this.graph.getModel();
  protected sqlCode = '';
  protected relation = Relations;
  protected radioModel = 'OneToOne';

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

  protected saveColumn(): void {
    // The form that calls this is only shown while a column is selected.
    const selection = this.selection();

    if (selection === null) {
      return;
    }

    const { cell, column } = selection;

    if (column.primaryKey) {
      column.notNull = false;
      column.unique = false;
    }

    this.graph.getModel().setValue(cell, column);
    this.selection.set(null);
  }

  protected changeRelationType(relation: Relations): void {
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
    this.sqlCode = '';

    if (this.isErdValid()) {
      this.generateSql();
      this.modalRef = this.modalService.show(template, { class: 'modal-lg' });
    } else {
      alert('Nazwy tabel muszą być unikalne oraz nazwy kolumn w danej tabeli muszą być unikalne');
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

        this.selection.set({
          cell,
          tableName: Utility.tableOf(table).name,
          column: Utility.columnOf(cell).clone(),
        });
      } else {
        this.selection.set(null);
      }

      evt.consume();
    });
  }

  private generateSql(): void {
    const parent = this.graph.getDefaultParent();
    const childCount = this.model.getChildCount(parent);
    let relations = '';

    for (let i = 0; i < childCount; i++) {
      const child = this.model.getChildAt(parent, i);

      if (!this.model.isEdge(child) && !Utility.tableOf(child).isAbstract) {
        const table = Utility.tableOf(child);

        this.sqlCode += '\nCREATE TABLE IF NOT EXISTS ' + table.name + ' (';
        this.sqlCode += table.generateSql();
        table.columns.forEach((column) => {
          if (column.foreignKey) {
            relations += column.foreignKey.generateSql();
          }
        });
        this.sqlCode = this.sqlCode.slice(0, -1);
        this.sqlCode += '\n);';
        this.sqlCode += '\n';
      } else if (this.model.isEdge(child)) {
        const edgeValue = Utility.edgeValueOf(child);

        if (edgeValue instanceof Relation) {
          this.sqlCode += edgeValue.generateSql();
        }
      }
    }

    this.sqlCode += relations;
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
}
