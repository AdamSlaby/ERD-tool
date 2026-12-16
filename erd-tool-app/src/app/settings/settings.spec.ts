import { Relations } from '../enums/relation.enum';
import { Table } from '../model/table';
import { Styles } from '../styles/vertex-styles';
import { Settings } from './settings';

/** The arrows mxgraph draws an edge with: its own style over the default edge style. */
function arrowsOf(graph: mxGraph, edge: mxCell): { startArrow: unknown; endArrow: unknown } {
	const style = graph.getCellStyle(edge);

	return { startArrow: style['startArrow'], endArrow: style['endArrow'] };
}

describe('Settings: relation edges', () => {
	let graph: mxGraph;
	let relationType = Relations.ONE_TO_ONE;

	beforeEach(() => {
		const editor = new mxEditor();

		graph = editor.graph;
		new Settings(editor, () => relationType).install();
		Styles.registerEdgeStyles(graph);
	});

	/** What the app does when a relation button is pressed. */
	function chooseRelationType(kind: Relations): void {
		relationType = kind;
		Styles.useDefaultEdgeStyle(graph, kind);
	}

	function addTable(name: string): mxCell {
		return graph.addCell(new Table(name).getTableCell(), graph.getDefaultParent());
	}

	it('keeps the arrows of its kind when another relation type is chosen afterwards', () => {
		const book = addTable('Book');
		const author = addTable('Author');

		chooseRelationType(Relations.ONE_TO_MANY);

		const edge = graph.insertEdge(graph.getDefaultParent(), null, '', book, author);

		expect(arrowsOf(graph, edge)).toEqual({ startArrow: 'oneToMany', endArrow: 'none' });

		chooseRelationType(Relations.MANY_TO_MANY);

		expect(arrowsOf(graph, edge)).toEqual({ startArrow: 'oneToMany', endArrow: 'none' });
	});
});

describe('Settings: each relation kind', () => {
	it.each([
		[Relations.ONE_TO_ONE, { startArrow: 'none', endArrow: 'none' }],
		[Relations.ONE_TO_MANY, { startArrow: 'oneToMany', endArrow: 'none' }],
		[Relations.MANY_TO_MANY, { startArrow: 'oneToMany', endArrow: 'oneToMany' }],
		[Relations.INHERITANCE, { startArrow: 'none', endArrow: 'block' }],
	])('kind %s keeps its arrows %j whatever is chosen next', (kind, arrows) => {
		const editor = new mxEditor();
		const graph = editor.graph;
		let chosen = kind;

		new Settings(editor, () => chosen).install();
		Styles.registerEdgeStyles(graph);
		Styles.useDefaultEdgeStyle(graph, kind);

		const book = graph.addCell(new Table('Book').getTableCell(), graph.getDefaultParent());
		const author = graph.addCell(new Table('Author').getTableCell(), graph.getDefaultParent());
		const edge = graph.insertEdge(graph.getDefaultParent(), null, '', book, author);

		for (const next of [
			Relations.ONE_TO_ONE,
			Relations.ONE_TO_MANY,
			Relations.MANY_TO_MANY,
			Relations.INHERITANCE,
		]) {
			chosen = next;
			Styles.useDefaultEdgeStyle(graph, next);

			expect(arrowsOf(graph, edge)).toEqual(arrows);
		}
	});
});
