import type { CubicBezierCurve, Line, QuadraticBezierCurve } from './SvgFigures';

export type TStandardFigure = Line | CubicBezierCurve | QuadraticBezierCurve;

export interface ISvgShape {
  readonly figures: TStandardFigure[];
  readonly isClosed: boolean;
}

export interface ISvgViewBox {
  readonly height: number;
  readonly minX: number;
  readonly minY: number;
  readonly width: number;
}

export interface ISvgParserResult {
  readonly shapes: ISvgShape[];
  readonly viewBox: ISvgViewBox | undefined;
}
