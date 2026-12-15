/// <reference types="@typed-mxgraph/typed-mxgraph" />

// mxgraph is loaded as global scripts (angular.json "scripts"), not imported. These
// declarations give the globals the app uses the types from @typed-mxgraph/typed-mxgraph.
// `import type` is erased, so no copy of mxgraph enters the bundle.
import type * as mxgraph from 'mxgraph';

declare global {
  const mxCell: typeof mxgraph.mxCell;

  type mxCell = mxgraph.mxCell;

  const mxConstants: typeof mxgraph.mxConstants;
  const mxEdgeStyle: typeof mxgraph.mxEdgeStyle;
  const mxEditor: typeof mxgraph.mxEditor;

  type mxEditor = mxgraph.mxEditor;

  const mxEvent: typeof mxgraph.mxEvent;

  type mxEventObject = mxgraph.mxEventObject;

  const mxGeometry: typeof mxgraph.mxGeometry;

  type mxGeometry = mxgraph.mxGeometry;
  type mxGraph = mxgraph.mxGraph;
  type mxGraphModel = mxgraph.mxGraphModel;

  const mxMarker: typeof mxgraph.mxMarker;
  const mxPerimeter: typeof mxgraph.mxPerimeter;

  type mxPopupMenu = mxgraph.mxPopupMenu;

  const mxRectangle: typeof mxgraph.mxRectangle;
  const mxStackLayout: typeof mxgraph.mxStackLayout;

  type mxStackLayout = mxgraph.mxStackLayout;
  type mxStylesheet = mxgraph.mxStylesheet;

  const mxUtils: typeof mxgraph.mxUtils;
}

declare module 'mxgraph' {
  interface mxCell {
    // mxCell.insert's index is optional in mxgraph (it defaults to the end); the typings
    // only declare the two-argument form.
    insert(child: mxCell): mxCell;
  }
}
