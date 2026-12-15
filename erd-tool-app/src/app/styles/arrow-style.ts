declare const mxMarker: any;

export abstract class ArrowStyle {
  public static addOneToManyArrow() {
    // eslint-disable-next-line @typescript-eslint/max-params -- mxMarker.addMarker calls its factory with these arguments; mxgraph defines the signature
    mxMarker.addMarker('oneToMany', (canvas, shape, type, pe, unitX, unitY, size, source, sw) => {
      const nx = unitX * (size + sw + 9);
      const ny = unitY * (size + sw + 9);

      return () => {
        canvas.begin();
        canvas.moveTo(pe.x - nx - ny / 2, pe.y - ny + nx / 2);
        canvas.moveTo(pe.x + ny / 2, pe.y - nx / 2);
        canvas.lineTo(pe.x - nx, pe.y - ny);
        canvas.lineTo(pe.x - ny / 2, pe.y + nx / 2);
        canvas.stroke();
      };
    });
  }
}
