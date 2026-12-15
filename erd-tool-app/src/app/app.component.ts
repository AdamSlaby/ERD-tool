import { NgClass } from '@angular/common';
import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  TemplateRef,
  ViewChild,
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
  // Set by the column click listener before isColumnClicked shows the side form.
  protected column!: Column;
  // Set together with column by the column click listener.
  private chosenCell!: mxCell;
  // Set by openModal before the modal template that uses it is shown.
  protected modalRef!: BsModalRef;
  protected chosenTableName = '';
  private readonly graph = this.editor.graph;
  private readonly model = this.graph.getModel();
  protected sqlCode = '';
  protected relation = Relations;
  protected radioModel = 'OneToOne';
  protected isColumnClicked = false;

  private readonly modalService = inject(BsModalService);

  // The container is always in the template (never inside @if), so the static query
  // has it before ngAfterViewInit.
  @ViewChild('graphContainer', { static: true })
  private graphContainer!: ElementRef<HTMLDivElement>;

  public ngAfterViewInit(): void {
    this.editor.setGraphContainer(this.graphContainer.nativeElement);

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
    if (this.column.primaryKey) {
      this.column.notNull = false;
      this.column.unique = false;
    }

    this.graph.getModel().setValue(this.chosenCell, this.column);
    this.isColumnClicked = false;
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
      // mxEventObject.getProperty returns any; mxGraph.click documents these two.
      const cell = evt.getProperty('cell') as mxCell | null;
      const event = evt.getProperty('event') as MouseEvent;

      if (Utility.isColumnClicked(cell, this.graph, event)) {
        const table = Utility.getTableCell(this.graph, cell);

        this.chosenTableName = Utility.tableOf(table).name;
        this.chosenCell = cell;
        this.column = Utility.columnOf(cell).clone();
        this.isColumnClicked = true;
      } else {
        this.isColumnClicked = false;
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
