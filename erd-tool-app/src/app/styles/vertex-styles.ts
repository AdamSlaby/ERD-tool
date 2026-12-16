import { Relations } from '../enums/relation.enum';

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

	/** Registers a named style for each relation kind, so that every edge keeps the arrows of its own kind. */
	public static registerEdgeStyles(graph: mxGraph): void {
		for (const kind of [
			Relations.ONE_TO_ONE,
			Relations.ONE_TO_MANY,
			Relations.MANY_TO_MANY,
			Relations.INHERITANCE,
		]) {
			graph.getStylesheet().putCellStyle(this.edgeStyleName(kind), this.edgeStyleOf(kind));
		}
	}

	/**
	 * Makes the default edge style that of a relation kind. mxgraph draws the edge that is being dragged out with
	 * the default style, so it shows the kind that will be created.
	 */
	public static useDefaultEdgeStyle(graph: mxGraph, kind: Relations): void {
		Object.assign(graph.getStylesheet().getDefaultEdgeStyle(), this.edgeStyleOf(kind));
	}

	public static edgeStyleName(kind: Relations): string {
		switch (kind) {
			case Relations.ONE_TO_ONE:
				return 'oneToOneRelation';
			case Relations.ONE_TO_MANY:
				return 'oneToManyRelation';
			case Relations.MANY_TO_MANY:
				return 'manyToManyRelation';
			case Relations.INHERITANCE:
				return 'inheritanceRelation';
		}
	}

	private static edgeStyleOf(kind: Relations): mxStyleMap {
		const edge: mxStyleMap = {};

		edge[mxConstants.STYLE_LABEL_BACKGROUNDCOLOR] = '#FFFFFF';
		edge[mxConstants.STYLE_STROKECOLOR] = '#000000';
		edge[mxConstants.STYLE_STROKEWIDTH] = '2';
		edge[mxConstants.STYLE_ROUNDED] = true;
		edge[mxConstants.STYLE_EDGE] = mxEdgeStyle.EntityRelation;

		switch (kind) {
			case Relations.ONE_TO_ONE:
				return this.withArrows(edge, { start: 'none', end: 'none', endFill: '1', endSize: 'endSize' });
			case Relations.ONE_TO_MANY:
				return this.withArrows(edge, { start: 'oneToMany', end: 'none', endFill: '1', endSize: 'endSize' });
			case Relations.MANY_TO_MANY:
				return this.withArrows(edge, { start: 'oneToMany', end: 'oneToMany', endFill: '1', endSize: '5' });
			case Relations.INHERITANCE:
				return this.withArrows(edge, { start: 'none', end: 'block', endFill: '0', endSize: '16' });
		}
	}

	private static withArrows(
		edge: mxStyleMap,
		arrows: { start: string; end: string; endFill: string; endSize: string },
	): mxStyleMap {
		edge[mxConstants.STYLE_STARTARROW] = arrows.start;
		edge[mxConstants.STYLE_ENDARROW] = arrows.end;
		edge[mxConstants.STYLE_ENDFILL] = arrows.endFill;
		edge[mxConstants.STYLE_ENDSIZE] = arrows.endSize;

		return edge;
	}
}
