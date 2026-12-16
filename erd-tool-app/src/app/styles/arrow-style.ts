export abstract class ArrowStyle {
    public static addOneToManyArrow(): void {
        mxMarker.addMarker(
            'oneToMany',
            // eslint-disable-next-line @typescript-eslint/max-params -- mxMarker.addMarker calls its factory with these arguments; mxgraph defines the signature
            (canvas, _shape, _type, endPoint, unitX, unitY, size, _source, strokeWidth) => {
                const offsetX = unitX * (size + strokeWidth + 9);
                const offsetY = unitY * (size + strokeWidth + 9);

                return (): void => {
                    canvas.begin();
                    canvas.moveTo(
                        endPoint.x - offsetX - offsetY / 2,
                        endPoint.y - offsetY + offsetX / 2,
                    );
                    canvas.moveTo(endPoint.x + offsetY / 2, endPoint.y - offsetX / 2);
                    canvas.lineTo(endPoint.x - offsetX, endPoint.y - offsetY);
                    canvas.lineTo(endPoint.x - offsetY / 2, endPoint.y + offsetX / 2);
                    canvas.stroke();
                };
            },
        );
    }
}
