import { Point, type ISvgShape, type ISvgViewBox, type TStandardFigure } from '@svg-parser';
import type { ISvgNormalizerOptions, ISvgNormalizerResult } from './SvgNormalizer.types';
import { SvgWindingCorrector } from '@svg-winding-corrector';

interface IAggregatedBoundingBox {
  xMax: number;
  xMin: number;
  yMax: number;
  yMin: number;
}

export class SvgNormalizer {
  public normalize(shapes: ISvgShape[], options: ISvgNormalizerOptions): ISvgNormalizerResult {
    if (!shapes.length) {
      throw new Error('SVG_NORMALIZER_EMPTY_INPUT: No shapes provided for normalization.');
    }

    // Remove duplicate decorative layers (gradients, shadows) BEFORE computing
    // the bounding box so that scaling is based on the icon's actual extent.
    const windingCorrector = new SvgWindingCorrector();
    const deduplicatedShapes = windingCorrector.correct(shapes);

    const boundingBox = options.viewBox ? this.viewBoxToBoundingBox(options.viewBox) : this.computeAggregateBoundingBox(deduplicatedShapes);
    const svgWidth = boundingBox.xMax - boundingBox.xMin;
    const svgHeight = boundingBox.yMax - boundingBox.yMin;

    if (!svgWidth || !svgHeight) {
      throw new Error('SVG_NORMALIZER_ZERO_DIMENSION: Bounding box has zero width or height.');
    }

    const fontHeight = options.ascender - options.descender;
    const scaleFactor = fontHeight / svgHeight;

    const normalizedShapes = deduplicatedShapes.map((shape) => {
      const normalizedFigures = shape.figures.map((figure) => {
        const transformed = this.transformFigure(figure, scaleFactor, boundingBox, options);
        return this.roundFigure(transformed);
      });

      return { figures: normalizedFigures, isClosed: shape.isClosed };
    });

    const advanceWidth = Math.round(svgWidth * scaleFactor);

    return { advanceWidth, shapes: normalizedShapes };
  }

  private computeAggregateBoundingBox(shapes: ISvgShape[]): IAggregatedBoundingBox {
    let xMin = Infinity;
    let xMax = -Infinity;
    let yMin = Infinity;
    let yMax = -Infinity;

    for (const shape of shapes) {
      for (const figure of shape.figures) {
        const figureBoundingBox = figure.boundingBox;

        xMin = Math.min(xMin, figureBoundingBox.xMin);
        xMax = Math.max(xMax, figureBoundingBox.xMax);
        yMin = Math.min(yMin, figureBoundingBox.yMin);
        yMax = Math.max(yMax, figureBoundingBox.yMax);
      }
    }

    return { xMax, xMin, yMax, yMin };
  }

  private roundCoordinate(value: number): number {
    // Clean up floating-point noise (e.g. 150.4999999998 → 150.5) before
    // snapping to integer. This ensures nearly-identical values produced by
    // independent arithmetic paths always round to the same integer.
    const cleaned = Math.round(value * 1e6) / 1e6;
    return Math.round(cleaned);
  }

  private roundFigure(figure: TStandardFigure): TStandardFigure {
    return figure.withPoints(figure.values.map((p) => new Point([this.roundCoordinate(p.x), this.roundCoordinate(p.y)])));
  }

  private transformFigure(figure: TStandardFigure, scaleFactor: number, boundingBox: IAggregatedBoundingBox, options: ISvgNormalizerOptions): TStandardFigure {
    const translateX = -(boundingBox.xMin * scaleFactor);
    const translateY = options.descender + boundingBox.yMax * scaleFactor;

    return figure.transform((path) => path.scale(scaleFactor, -scaleFactor).translate(translateX, translateY));
  }

  private viewBoxToBoundingBox(viewBox: ISvgViewBox): IAggregatedBoundingBox {
    return {
      xMax: viewBox.minX + viewBox.width,
      xMin: viewBox.minX,
      yMax: viewBox.minY + viewBox.height,
      yMin: viewBox.minY
    };
  }
}
