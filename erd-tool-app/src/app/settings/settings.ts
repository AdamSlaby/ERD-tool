import { Utility } from '../logic/utility';
import { Column } from '../model/column';
import { ForeignKey } from '../model/foreign-key';
import { Relation } from '../model/relation';
import { NameValidator } from '../validator/name-validator';

declare const mxUtils: any;
declare const mxStackLayout: any;
declare const mxEvent: any;

export class Settings {
  private graph;
  private editor;

  public constructor(editor) {
    this.editor = editor;
    this.graph = editor.graph;
  }

  public setGeneralSettings() {
    this.graph.setConnectable(true);
    this.graph.setCellsDisconnectable(false);
    this.graph.setCellsCloneable(false);
    this.graph.allowDanglingEdges = false;
    this.graph.swimlaneNesting = false;
    this.editor.layoutSwimlanes = true;
  }

  public setCellProperties() {
    this.graph.isCellResizable = (cell) => {
      return this.graph.isSwimlane(cell);
    };

    this.graph.isCellMovable = (cell) => {
      return this.graph.isSwimlane(cell);
    };

    this.graph.isCellEditable = (cell) => {
      return !this.graph.getModel().isEdge(cell);
    };
  }

  public setLogicForCellValueChanged() {
    this.graph.getModel().valueForCellChanged = (cell, value) => {
      if (value.name != null) {
        if (NameValidator.validate(value.name)) {
          cell.value.setFields(value);

          return cell.value;
        }

        return cell.value;
      } else {
        const oldName = cell.value.name;

        if (value === '' || !NameValidator.validate(value)) {
          cell.value.name = oldName;
        } else {
          cell.value.name = value;
        }

        return oldName;
      }
    };
  }

  public setLayoutForSwimlane() {
    this.editor.createSwimlaneLayout = () => {
      const layout = new mxStackLayout(this.graph, false);

      layout.fill = true;
      layout.resizeParent = true;

      layout.isVertexMovable = () => {
        return true;
      };

      return layout;
    };
  }

  public setBehaviourOfRelationCreated() {
    const style = this.graph.stylesheet.getDefaultEdgeStyle();

    // eslint-disable-next-line @typescript-eslint/max-params -- overrides mxGraph.addEdge(edge, parent, source, target, index), whose signature mxgraph defines
    this.graph.addEdge = (edge, parent, source, target, index) => {
      if (Utility.isManyToManyRelation(this.graph.stylesheet.getDefaultEdgeStyle())) {
        if (source.value.isAbstract || target.value.isAbstract) {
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
        for (let ancestor = target.value; ancestor != null; ancestor = ancestor.parent) {
          if (ancestor === source.value) {
            mxUtils.alert('Relacja dziedziczenia nie może tworzyć cyklu');

            return null;
          }
        }

        source.value.parent = target.value;
        edge.value = 'Inheritance';
        edge.setStyle(style.toString());

        return this.graph.addCell(edge, parent, index, source, target);
      } else {
        if (source.value.isAbstract || target.value.isAbstract) {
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
          const column1 = this.graph.getModel().cloneCell(new Column('').getDefaultColumnCell());

          column1.value.name = primaryKey.value.name + '_FK';
          column1.value.type = primaryKey.value.type;
          // One to one: each row of the target may be referenced by at most one row.
          column1.value.unique = Utility.isOneToOneRelation(style);
          column1.value.foreignKey = new ForeignKey({
            referenceTable: target,
            referenceColumn: primaryKey,
            sourceTable: source,
            column: column1,
          });

          edge.setStyle(style.toString());
          this.graph.addCell(column1, source);
          source.value.addColumn(column1.value);
          source = column1;
          target = primaryKey;

          return this.graph.addCell(edge, parent, index, source, target);
        } finally {
          this.graph.getModel().endUpdate();
        }
      }

      return null;
    };
  }

  public setDeletedEdgeListener() {
    this.graph.addListener(mxEvent.REMOVE_CELLS, (_sender, evt) => {
      const cells = evt.getProperty('cells');

      for (const cell of cells) {
        if (this.graph.getModel().isEdge(cell) && !cell.value) {
          const terminal = this.graph.getModel().getTerminal(cell, true);

          // The foreign key column was removed along with its relation (for example by
          // "Usuń kolumnę"): nothing is left to clean up.
          if (!this.graph.getModel().contains(terminal)) {
            continue;
          }

          Utility.getTableCell(this.graph, terminal).value.deleteColumn(terminal.value);
          this.graph.getModel().remove(terminal);
        } else if (this.graph.getModel().isEdge(cell) && cell.value === 'Inheritance') {
          // The child stops inheriting, whether the relation or either table was removed.
          const child = this.graph.getModel().getTerminal(cell, true);
          const parent = this.graph.getModel().getTerminal(cell, false);

          if (child.value.parent === parent.value) {
            child.value.parent = null;
          }
        }
      }
    });
  }

  public setValueForCell() {
    this.graph.convertValueToString = (cell) => {
      if (cell.value != null && cell.value.name != null) {
        return cell.value.name;
      }

      return null;
    };
  }

  public setVisibleLabels() {
    this.graph.getLabel = (cell) => {
      if (this.graph.isHtmlLabel(cell)) {
        let label = '';

        if (cell.value.primaryKey) {
          label +=
            '<img alt="primary key" src="assets/key.png" width="16" height="16" align="top">&nbsp;';
        }

        if (cell.value.foreignKey) {
          label +=
            '<img alt="foreign key" src="assets/foreignKey.png" width="16" height="16" align="top">&nbsp;';
        }

        if (cell.value.unique) {
          label +=
            '<img alt="unique" src="assets/unique.png" width="16" height="16" align="top">&nbsp;';
        }

        if (cell.value.notNull) {
          label +=
            '<img alt="not null" src="assets/notNull.png" width="16" height="16" align="top">&nbsp;';
        }

        return (
          label +
          mxUtils.htmlEntities(cell.value.name, false) +
          ': typ ' +
          mxUtils.htmlEntities(cell.value.type, false)
        );
      }

      if (this.graph.isSwimlane(cell)) {
        return mxUtils.htmlEntities(cell.value.name, false);
      }

      // Was mxGraph.prototype.getLabel.apply(this, arguments). In this arrow function
      // `this` is Settings and `arguments` (of setVisibleLabels) is empty, so mxGraph's
      // getLabel always returned '': relation edges have never shown a label.
      return '';
    };
  }

  public setCellHtmlLabel() {
    this.graph.isHtmlLabel = (cell) => {
      return !this.graph.isSwimlane(cell) && !this.graph.getModel().isEdge(cell);
    };
  }
}
