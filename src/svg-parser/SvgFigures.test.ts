import svgpath from 'svgpath';
import { CubicBezierCurve, Line, Point, QuadraticBezierCurve, pathToFigures } from './SvgFigures';

const toPairs = (points: Point[]) => points.map((p) => [p.x, p.y]);

describe('SvgFigures', () => {
  describe('Point', () => {
    it('should store its coordinates', () => {
      const point = new Point([3, -4]);

      expect(point.x).toBe(3);
      expect(point.y).toBe(-4);
    });
  });

  describe('Line', () => {
    const line = new Line([new Point([1, 2]), new Point([3, 4])]);

    it('should expose its end points as P0 and P1', () => {
      expect(line.P0).toEqual({ x: 1, y: 2 });
      expect(line.P1).toEqual({ x: 3, y: 4 });
    });

    it('should serialize to path data', () => {
      expect(line.toPathData()).toBe('M1 2L3 4');
    });

    it('should compute its bounding box', () => {
      expect(line.boundingBox).toEqual({ xMax: 3, xMin: 1, yMax: 4, yMin: 2 });
    });
  });

  describe('bounding boxes of curves', () => {
    it('should use the extent of a cubic curve, not its control points', () => {
      const curve = new CubicBezierCurve([new Point([0, 0]), new Point([0, 100]), new Point([100, 100]), new Point([100, 0])]);

      expect(curve.boundingBox.xMin).toBeCloseTo(0);
      expect(curve.boundingBox.xMax).toBeCloseTo(100);
      expect(curve.boundingBox.yMin).toBeCloseTo(0);
      expect(curve.boundingBox.yMax).toBeCloseTo(75);
    });

    it('should use the extent of a quadratic curve, not its control point', () => {
      const curve = new QuadraticBezierCurve([new Point([0, 0]), new Point([50, 100]), new Point([100, 0])]);

      expect(curve.boundingBox.yMax).toBeCloseTo(50);
    });
  });

  describe('path data', () => {
    it('should serialize curves with their command letter', () => {
      expect(new QuadraticBezierCurve([new Point([0, 0]), new Point([1, 1]), new Point([2, 0])]).toPathData()).toBe('M0 0Q1 1 2 0');
      expect(new CubicBezierCurve([new Point([0, 0]), new Point([1, 1]), new Point([2, 1]), new Point([3, 0])]).toPathData()).toBe('M0 0C1 1 2 1 3 0');
    });
  });

  describe('clone', () => {
    it('should return an equal figure of the same type with its own points', () => {
      const curve = new QuadraticBezierCurve([new Point([0, 0]), new Point([1, 1]), new Point([2, 0])]);
      const clone = curve.clone();

      expect(clone).toBeInstanceOf(QuadraticBezierCurve);
      expect(clone).not.toBe(curve);
      expect(clone.values).toEqual(curve.values);
      expect(clone.values[0]).not.toBe(curve.values[0]);
    });
  });

  describe('withPoints', () => {
    it('should return a figure of the same type with the new points', () => {
      const line = new Line([new Point([0, 0]), new Point([1, 1])]);
      const moved = line.withPoints([new Point([5, 5]), new Point([6, 6])]);

      expect(moved).toBeInstanceOf(Line);
      expect(toPairs(moved.values)).toEqual([
        [5, 5],
        [6, 6]
      ]);
      expect(toPairs(line.values)).toEqual([
        [0, 0],
        [1, 1]
      ]);
    });
  });

  describe('transform', () => {
    it.each([
      ['Line', new Line([new Point([0, 0]), new Point([1, 0])])],
      ['QuadraticBezierCurve', new QuadraticBezierCurve([new Point([0, 0]), new Point([1, 1]), new Point([2, 0])])],
      ['CubicBezierCurve', new CubicBezierCurve([new Point([0, 0]), new Point([1, 1]), new Point([2, 1]), new Point([3, 0])])]
    ])('should keep the %s type and move every point', (_name, figure) => {
      const moved = figure.transform((path) => path.translate(10, 20));

      expect(moved.constructor).toBe(figure.constructor);
      expect(toPairs(moved.values)).toEqual(toPairs(figure.values).map(([x, y]) => [x + 10, y + 20]));
    });

    it('should not change the original figure', () => {
      const line = new Line([new Point([0, 0]), new Point([1, 0])]);

      line.transform((path) => path.scale(5));

      expect(toPairs(line.values)).toEqual([
        [0, 0],
        [1, 0]
      ]);
    });

    it('should rotate about the origin the same way SVG does', () => {
      const line = new Line([new Point([0, 0]), new Point([10, 0])]);
      const rotated = line.transform((path) => path.rotate(90));

      expect(rotated.P1.x).toBeCloseTo(0);
      expect(rotated.P1.y).toBeCloseTo(10);
    });
  });

  describe('pathToFigures', () => {
    it('should turn L, Q and C segments into figures that start at the current point', () => {
      const figures = pathToFigures(svgpath('M0 0L10 0Q15 5 10 10C5 15 0 15 0 10'));

      expect(figures.map((figure) => figure.constructor)).toEqual([Line, QuadraticBezierCurve, CubicBezierCurve]);
      expect(figures.map((figure) => toPairs(figure.values))).toEqual([
        [
          [0, 0],
          [10, 0]
        ],
        [
          [10, 0],
          [15, 5],
          [10, 10]
        ],
        [
          [10, 10],
          [5, 15],
          [0, 15],
          [0, 10]
        ]
      ]);
    });

    it('should resolve relative segments to absolute coordinates', () => {
      const figures = pathToFigures(svgpath('M5 5l10 0'));

      expect(toPairs(figures[0].values)).toEqual([
        [5, 5],
        [15, 5]
      ]);
    });
  });
});
