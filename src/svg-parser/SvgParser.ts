import * as cheerio from 'cheerio';
import type { Element } from 'domhandler';
import svgpath from 'svgpath';
import { CubicBezierCurve, Line, Point, QuadraticBezierCurve, pathToFigures } from './SvgFigures';
import type { ISvgParserResult, ISvgShape, ISvgViewBox, TStandardFigure } from './SvgParser.types';

export class SvgParser {
  public parse(svgContent: string): ISvgParserResult {
    const $ = cheerio.load(svgContent, { xmlMode: true });
    const svgElement = $('svg');

    const viewBox = this.parseViewBox(svgElement);
    const shapes: ISvgShape[] = [];

    this.processChildren($, svgElement, shapes, '');

    return { shapes, viewBox };
  }

  private applyTransformsToFigures(figures: TStandardFigure[], transform: string): TStandardFigure[] {
    if (!transform) {
      return figures;
    }

    return figures.map((figure) => figure.transform((path) => path.transform(transform)));
  }

  private createArcCurveFigures(startX: number, startY: number, rx: number, ry: number, xAxisRotation: number, largeArcFlag: number, sweepFlag: number, endX: number, endY: number): TStandardFigure[] {
    const arcPath = svgpath(`M${startX} ${startY}A${Math.abs(rx)} ${Math.abs(ry)} ${xAxisRotation} ${largeArcFlag} ${sweepFlag} ${endX} ${endY}`);

    return pathToFigures(arcPath.unarc());
  }

  private createCircleFigures(cx: number, cy: number, r: number): TStandardFigure[] {
    return this.createEllipseFigures(cx, cy, r, r);
  }

  private createEllipseFigures(cx: number, cy: number, rx: number, ry: number): TStandardFigure[] {
    const ellipsePath = svgpath(`M${cx + rx} ${cy}A${rx} ${ry} 0 0 1 ${cx} ${cy + ry}A${rx} ${ry} 0 0 1 ${cx - rx} ${cy}A${rx} ${ry} 0 0 1 ${cx} ${cy - ry}A${rx} ${ry} 0 0 1 ${cx + rx} ${cy}`);

    return pathToFigures(ellipsePath.unarc());
  }

  private createLineFigure(x1: number, y1: number, x2: number, y2: number): TStandardFigure {
    const startPoint = new Point([x1, y1]);
    const endPoint = new Point([x2, y2]);

    return new Line([startPoint, endPoint]);
  }

  private createPolygonFigures(points: number[]): TStandardFigure[] {
    const polygonPoints: Point[] = [];

    for (let i = 0; i < points.length; i += 2) {
      polygonPoints.push(new Point([points[i], points[i + 1]]));
    }

    return polygonPoints.map((point, index) => new Line([point, polygonPoints[(index + 1) % polygonPoints.length]]));
  }

  private getNumericAttribute($element: cheerio.Cheerio<Element>, attributeName: string, defaultValue: number): number {
    const value = $element.attr(attributeName);

    if (value === undefined || value === '') {
      return defaultValue;
    }

    const parsed = parseFloat(value);

    return isNaN(parsed) ? defaultValue : parsed;
  }

  private parseCircleElement($element: cheerio.Cheerio<Element>): ISvgShape[] {
    const cx = this.getNumericAttribute($element, 'cx', 0);
    const cy = this.getNumericAttribute($element, 'cy', 0);
    const r = this.getNumericAttribute($element, 'r', 0);

    if (r <= 0) {
      return [];
    }

    const figures = this.createCircleFigures(cx, cy, r);

    return [{ figures, isClosed: true }];
  }

  private parseEllipseElement($element: cheerio.Cheerio<Element>): ISvgShape[] {
    const cx = this.getNumericAttribute($element, 'cx', 0);
    const cy = this.getNumericAttribute($element, 'cy', 0);
    const rx = this.getNumericAttribute($element, 'rx', 0);
    const ry = this.getNumericAttribute($element, 'ry', 0);

    if (rx <= 0 || ry <= 0) {
      return [];
    }

    const figures = this.createEllipseFigures(cx, cy, rx, ry);

    return [{ figures, isClosed: true }];
  }

  private parseLineElement($element: cheerio.Cheerio<Element>): ISvgShape[] {
    const x1 = this.getNumericAttribute($element, 'x1', 0);
    const y1 = this.getNumericAttribute($element, 'y1', 0);
    const x2 = this.getNumericAttribute($element, 'x2', 0);
    const y2 = this.getNumericAttribute($element, 'y2', 0);

    const figure = this.createLineFigure(x1, y1, x2, y2);

    return [{ figures: [figure], isClosed: false }];
  }

  private parsePathData(d: string): ISvgShape[] {
    const shapes: ISvgShape[] = [];
    let figures: TStandardFigure[] = [];
    let subPathStartX = 0;
    let subPathStartY = 0;

    const finishSubPath = (isClosed: boolean) => {
      if (figures.length > 0) {
        shapes.push({ figures, isClosed });
      }

      figures = [];
    };

    const path = svgpath(d).abs().unshort().unarc();

    path.iterate((segment, _index, x, y) => {
      switch (segment[0]) {
        case 'M':
          finishSubPath(false);
          subPathStartX = segment[1];
          subPathStartY = segment[2];
          break;
        case 'L':
          figures.push(this.createLineFigure(x, y, segment[1], segment[2]));
          break;
        case 'H':
          figures.push(this.createLineFigure(x, y, segment[1], y));
          break;
        case 'V':
          figures.push(this.createLineFigure(x, y, x, segment[1]));
          break;
        case 'C':
          figures.push(new CubicBezierCurve([new Point([x, y]), new Point([segment[1], segment[2]]), new Point([segment[3], segment[4]]), new Point([segment[5], segment[6]])]));
          break;
        case 'Q':
          figures.push(new QuadraticBezierCurve([new Point([x, y]), new Point([segment[1], segment[2]]), new Point([segment[3], segment[4]])]));
          break;
        case 'Z':
        case 'z':
          if (x !== subPathStartX || y !== subPathStartY) {
            figures.push(this.createLineFigure(x, y, subPathStartX, subPathStartY));
          }

          finishSubPath(true);
          break;
      }
    });

    finishSubPath(false);

    return shapes;
  }

  private parsePointsAttribute(pointsString: string): number[] {
    const numbers: number[] = [];
    const regex = /[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g;
    let match: RegExpExecArray | null;

    while ((match = regex.exec(pointsString)) !== null) {
      numbers.push(parseFloat(match[0]));
    }

    return numbers.length % 2 === 0 ? numbers : numbers.slice(0, -1);
  }

  private parsePolygonElement($element: cheerio.Cheerio<Element>): ISvgShape[] {
    const pointsString = $element.attr('points') ?? '';
    const points = this.parsePointsAttribute(pointsString);

    if (points.length < 6) {
      return [];
    }

    const figures = this.createPolygonFigures(points);

    return [{ figures, isClosed: true }];
  }

  private parsePolylineElement($element: cheerio.Cheerio<Element>): ISvgShape[] {
    const pointsString = $element.attr('points') ?? '';
    const points = this.parsePointsAttribute(pointsString);

    if (points.length < 4) {
      return [];
    }

    const figures: TStandardFigure[] = [];

    for (let i = 0; i < points.length - 2; i += 2) {
      const lineFigure = this.createLineFigure(points[i], points[i + 1], points[i + 2], points[i + 3]);
      figures.push(lineFigure);
    }

    return [{ figures, isClosed: false }];
  }

  private parseRectElement($element: cheerio.Cheerio<Element>): ISvgShape[] {
    const x = this.getNumericAttribute($element, 'x', 0);
    const y = this.getNumericAttribute($element, 'y', 0);
    const width = this.getNumericAttribute($element, 'width', 0);
    const height = this.getNumericAttribute($element, 'height', 0);
    const rx = this.getNumericAttribute($element, 'rx', 0);
    const ry = this.getNumericAttribute($element, 'ry', 0);

    if (width <= 0 || height <= 0) {
      return [];
    }

    if (rx > 0 || ry > 0) {
      return this.parseRoundedRect(x, y, width, height, rx, ry);
    }

    const figures = this.createPolygonFigures([x, y, x + width, y, x + width, y + height, x, y + height]);

    return [{ figures, isClosed: true }];
  }

  private parseRoundedRect(x: number, y: number, width: number, height: number, rx: number, ry: number): ISvgShape[] {
    const effectiveRx = Math.min(rx > 0 ? rx : ry, width / 2);
    const effectiveRy = Math.min(ry > 0 ? ry : rx, height / 2);

    const figures: TStandardFigure[] = [];

    const topLineStart = new Point([x + effectiveRx, y]);
    const topLineEnd = new Point([x + width - effectiveRx, y]);
    figures.push(new Line([topLineStart, topLineEnd]));

    const topRightArcFigures = this.createArcCurveFigures(x + width - effectiveRx, y, effectiveRx, effectiveRy, 0, 0, 1, x + width, y + effectiveRy);
    figures.push(...topRightArcFigures);

    const rightLineStart = new Point([x + width, y + effectiveRy]);
    const rightLineEnd = new Point([x + width, y + height - effectiveRy]);
    figures.push(new Line([rightLineStart, rightLineEnd]));

    const bottomRightArcFigures = this.createArcCurveFigures(x + width, y + height - effectiveRy, effectiveRx, effectiveRy, 0, 0, 1, x + width - effectiveRx, y + height);
    figures.push(...bottomRightArcFigures);

    const bottomLineStart = new Point([x + width - effectiveRx, y + height]);
    const bottomLineEnd = new Point([x + effectiveRx, y + height]);
    figures.push(new Line([bottomLineStart, bottomLineEnd]));

    const bottomLeftArcFigures = this.createArcCurveFigures(x + effectiveRx, y + height, effectiveRx, effectiveRy, 0, 0, 1, x, y + height - effectiveRy);
    figures.push(...bottomLeftArcFigures);

    const leftLineStart = new Point([x, y + height - effectiveRy]);
    const leftLineEnd = new Point([x, y + effectiveRy]);
    figures.push(new Line([leftLineStart, leftLineEnd]));

    const topLeftArcFigures = this.createArcCurveFigures(x, y + effectiveRy, effectiveRx, effectiveRy, 0, 0, 1, x + effectiveRx, y);
    figures.push(...topLeftArcFigures);

    return [{ figures, isClosed: true }];
  }

  private parseViewBox(svgElement: cheerio.Cheerio<Element>): ISvgViewBox | undefined {
    const viewBoxAttr = svgElement.attr('viewBox');

    if (!viewBoxAttr) {
      return undefined;
    }

    const parts = viewBoxAttr
      .trim()
      .split(/[\s,]+/)
      .map(Number);

    if (parts.length < 4 || parts.some(isNaN)) {
      return undefined;
    }

    return {
      height: parts[3],
      minX: parts[0],
      minY: parts[1],
      width: parts[2]
    };
  }

  private processChildren($: cheerio.CheerioAPI, parentElement: cheerio.Cheerio<Element>, shapes: ISvgShape[], parentTransform: string): void {
    parentElement.children().each((_index, child) => {
      const $child = $(child);
      const tagName = child.tagName.toLowerCase();

      const combinedTransform = `${parentTransform} ${$child.attr('transform') ?? ''}`.trim();

      if (tagName === 'g') {
        this.processChildren($, $child, shapes, combinedTransform);
        return;
      }

      const elementShapes = this.processShapeElement(tagName, $child);

      for (const shape of elementShapes) {
        const transformedFigures = this.applyTransformsToFigures(shape.figures, combinedTransform);
        shapes.push({ figures: transformedFigures, isClosed: shape.isClosed });
      }
    });
  }

  private processShapeElement(tagName: string, $element: cheerio.Cheerio<Element>): ISvgShape[] {
    switch (tagName) {
      case 'path':
        return this.parsePathData($element.attr('d') ?? '');
      case 'rect':
        return this.parseRectElement($element);
      case 'circle':
        return this.parseCircleElement($element);
      case 'ellipse':
        return this.parseEllipseElement($element);
      case 'line':
        return this.parseLineElement($element);
      case 'polygon':
        return this.parsePolygonElement($element);
      case 'polyline':
        return this.parsePolylineElement($element);
      default:
        return [];
    }
  }
}
