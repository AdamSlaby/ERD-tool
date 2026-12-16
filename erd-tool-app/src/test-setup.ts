// The app loads mxgraph as global scripts (angular.json "scripts"). Unit tests run in jsdom
// without them, so this creates the same globals from mxgraph's module, and specs can use
// real cells. The factory assigns its options to `this`, so it needs a `this`.
// The app's code calls $localize; the build provides it through the polyfills, the unit tests through this.
import '@angular/localize/init';
import mxgraphFactory from 'mxgraph';

const mxgraph = mxgraphFactory.call(globalThis, {
	mxLoadResources: false,
	mxLoadStylesheets: false,
});

Object.assign(globalThis, {
	mxCell: mxgraph.mxCell,
	mxConstants: mxgraph.mxConstants,
	mxEdgeStyle: mxgraph.mxEdgeStyle,
	mxEditor: mxgraph.mxEditor,
	mxEvent: mxgraph.mxEvent,
	mxGeometry: mxgraph.mxGeometry,
	mxMarker: mxgraph.mxMarker,
	mxPerimeter: mxgraph.mxPerimeter,
	mxRectangle: mxgraph.mxRectangle,
	mxStackLayout: mxgraph.mxStackLayout,
	mxUtils: mxgraph.mxUtils,
});
