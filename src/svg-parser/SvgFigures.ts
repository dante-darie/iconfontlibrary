import svgpath from 'svgpath';
import { svgPathBbox } from 'svg-path-bbox';

type TSvgPath = ReturnType<typeof svgpath>;

export interface IBoundingBox {
  readonly xMax: number;
  readonly xMin: number;
  readonly yMax: number;
  readonly yMin: number;
}

export class Point {
  public readonly x: number;
  public readonly y: number;

  constructor([x, y]: [number, number]) {
    this.x = x;
    this.y = y;
  }
}

abstract class Figure<TPoints extends Point[]> {
  public readonly values: TPoints;

  constructor(values: TPoints) {
    this.values = values;
  }

  public get P0(): Point {
    return this.values[0];
  }

  public get P1(): Point {
    return this.values[1];
  }

  public get boundingBox(): IBoundingBox {
    const [xMin, yMin, xMax, yMax] = svgPathBbox(this.toPathData());

    return { xMax, xMin, yMax, yMin };
  }

  protected abstract get command(): string;

  public clone(): this {
    return this.withPoints(this.values.map((p) => new Point([p.x, p.y])));
  }

  public toPathData(): string {
    const [start, ...rest] = this.values;

    return `M${start.x} ${start.y}${this.command}${rest.map((p) => `${p.x} ${p.y}`).join(' ')}`;
  }

  public transform(operations: (path: TSvgPath) => TSvgPath): this {
    const points: Point[] = [];

    operations(svgpath(this.toPathData()))
      .abs()
      .iterate((segment) => {
        const coordinates = segment.slice(1) as number[];

        for (let i = 0; i < coordinates.length; i += 2) {
          points.push(new Point([coordinates[i], coordinates[i + 1]]));
        }
      });

    return this.withPoints(points);
  }

  public withPoints(points: Point[]): this {
    const FigureClass = this.constructor as new (values: Point[]) => this;

    return new FigureClass(points);
  }
}

export class Line extends Figure<[Point, Point]> {
  protected get command(): string {
    return 'L';
  }
}

export class QuadraticBezierCurve extends Figure<[Point, Point, Point]> {
  protected get command(): string {
    return 'Q';
  }
}

export class CubicBezierCurve extends Figure<[Point, Point, Point, Point]> {
  protected get command(): string {
    return 'C';
  }
}

export function pathToFigures(path: TSvgPath): (Line | QuadraticBezierCurve | CubicBezierCurve)[] {
  const figures: (Line | QuadraticBezierCurve | CubicBezierCurve)[] = [];

  path.abs().iterate((segment, _index, x, y) => {
    const start = new Point([x, y]);
    const c = segment.slice(1) as number[];

    switch (segment[0]) {
      case 'L':
        figures.push(new Line([start, new Point([c[0], c[1]])]));
        break;
      case 'Q':
        figures.push(new QuadraticBezierCurve([start, new Point([c[0], c[1]]), new Point([c[2], c[3]])]));
        break;
      case 'C':
        figures.push(new CubicBezierCurve([start, new Point([c[0], c[1]]), new Point([c[2], c[3]]), new Point([c[4], c[5]])]));
        break;
    }
  });

  return figures;
}
