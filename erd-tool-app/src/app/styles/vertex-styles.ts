export abstract class Styles {
  public static getColumnStyle(): mxStyleMap {
    const style: mxStyleMap = {};

    style[mxConstants.STYLE_SHAPE] = mxConstants.SHAPE_RECTANGLE;
    style[mxConstants.STYLE_PERIMETER] = mxPerimeter.RectanglePerimeter;
    style[mxConstants.STYLE_ALIGN] = mxConstants.ALIGN_LEFT;
    style[mxConstants.STYLE_VERTICAL_ALIGN] = mxConstants.ALIGN_MIDDLE;
    style[mxConstants.STYLE_FONTCOLOR] = '#000000';
    style[mxConstants.STYLE_FONTSIZE] = '13';
    style[mxConstants.STYLE_FONTSTYLE] = 0;
    style[mxConstants.STYLE_SPACING_LEFT] = '3';

    return style;
  }

  public static getTableStyle(): mxStyleMap {
    const table: mxStyleMap = {};

    table[mxConstants.STYLE_SHAPE] = mxConstants.SHAPE_SWIMLANE;
    table[mxConstants.STYLE_PERIMETER] = mxPerimeter.RectanglePerimeter;
    table[mxConstants.STYLE_ALIGN] = mxConstants.ALIGN_CENTER;
    table[mxConstants.STYLE_VERTICAL_ALIGN] = mxConstants.ALIGN_TOP;
    table[mxConstants.STYLE_GRADIENTCOLOR] = '#ff2727';
    table[mxConstants.STYLE_FILLCOLOR] = '#FC5353';
    table[mxConstants.STYLE_SWIMLANE_FILLCOLOR] = '#ffffff';
    table[mxConstants.STYLE_STROKECOLOR] = '#ff0000';
    table[mxConstants.STYLE_STROKEWIDTH] = '2';
    table[mxConstants.STYLE_FONTCOLOR] = '#000000';
    table[mxConstants.STYLE_VERTICAL_ALIGN] = 'middle';
    table[mxConstants.STYLE_STARTSIZE] = '30';
    table[mxConstants.STYLE_FONTSIZE] = '15';
    table[mxConstants.SHADOW_OPACITY] = 0.5;
    table[mxConstants.STYLE_FONTSTYLE] = 1;
    table[mxConstants.STYLE_SHADOW] = 1;

    return table;
  }

  public static setOneToOneEdgeStyle(graph: mxGraph): void {
    const edge = graph.stylesheet.getDefaultEdgeStyle();

    this.setTypicalEdgeStyle(edge);
    edge[mxConstants.STYLE_ENDARROW] = 'none';
    edge[mxConstants.STYLE_STARTARROW] = 'none';
    edge[mxConstants.STYLE_ENDFILL] = '1';
    edge[mxConstants.STYLE_ENDSIZE] = 'endSize';
  }

  public static setOneToManyEdgeStyle(graph: mxGraph): void {
    const edge = graph.stylesheet.getDefaultEdgeStyle();

    this.setTypicalEdgeStyle(edge);
    edge[mxConstants.STYLE_ENDARROW] = 'none';
    edge[mxConstants.STYLE_STARTARROW] = 'oneToMany';
    edge[mxConstants.STYLE_ENDFILL] = '1';
    edge[mxConstants.STYLE_ENDSIZE] = 'endSize';
  }

  public static setManyToManyEdgeStyle(graph: mxGraph): void {
    const edge = graph.stylesheet.getDefaultEdgeStyle();

    this.setTypicalEdgeStyle(edge);
    edge[mxConstants.STYLE_ENDARROW] = 'oneToMany';
    edge[mxConstants.STYLE_STARTARROW] = 'oneToMany';
    edge[mxConstants.STYLE_ENDFILL] = '1';
    edge[mxConstants.STYLE_ENDSIZE] = '5';
  }

  public static setInheritanceEdgeStyle(graph: mxGraph): void {
    const edge = graph.stylesheet.getDefaultEdgeStyle();

    this.setTypicalEdgeStyle(edge);
    edge[mxConstants.STYLE_ENDARROW] = 'block';
    edge[mxConstants.STYLE_ENDFILL] = '0';
    edge[mxConstants.STYLE_ENDSIZE] = '16';
    edge[mxConstants.STYLE_STARTARROW] = 'none';
  }

  private static setTypicalEdgeStyle(edge: mxStyleMap): void {
    edge[mxConstants.STYLE_LABEL_BACKGROUNDCOLOR] = '#FFFFFF';
    edge[mxConstants.STYLE_STROKECOLOR] = '#000000';
    edge[mxConstants.STYLE_STROKEWIDTH] = '2';
    edge[mxConstants.STYLE_ROUNDED] = true;
    edge[mxConstants.STYLE_EDGE] = mxEdgeStyle.EntityRelation;
    // Known issue, kept as it is: mxgraph has no mxConstants.HTML, so this line sets a
    // style key named "undefined".
    // @ts-expect-error mxConstants.HTML does not exist
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access -- same reason
    edge[mxConstants.HTML] = '1';
  }
}
