import {
  CELL_LAYOUT,
  GRID_BOUNDS,
  MARKER_POSITIONS,
  SHEET_CANONICAL_H,
  SHEET_CANONICAL_W,
  TEMPLATE_CONFIGS,
} from '../data/glyphSets';
import { CornerPoints, GlyphData, TemplateMode, VectorPoint } from '../types/font';
import { vectorizeMaskToGlyph } from './vectorizer';

function solveLinear8(A: number[][], b: number[]): number[] | null {
  const n = 8;
  const M = A.map((row, i) => [...row, b[i]]);

  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    for (let r = col + 1; r < n; r++) {
      if (Math.abs(M[r][col]) > Math.abs(M[pivotRow][col])) {
        pivotRow = r;
      }
    }
    if (Math.abs(M[pivotRow][col]) < 1e-10) return null;
    [M[col], M[pivotRow]] = [M[pivotRow], M[col]];

    const div = M[col][col];
    for (let c = col; c <= n; c++) M[col][c] /= div;

    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const factor = M[r][col];
      for (let c = col; c <= n; c++) {
        M[r][c] -= factor * M[col][c];
      }
    }
  }

  return M.map((row) => row[n]);
}

/**
 * Compute 3x3 homography H mapping canonical destination (x, y) -> source image (u, v).
 */
function computeHomography(srcPts: VectorPoint[], dstPts: VectorPoint[]): number[] | null {
  const A: number[][] = [];
  const b: number[] = [];

  for (let i = 0; i < 4; i++) {
    const x = dstPts[i].x;
    const y = dstPts[i].y;
    const u = srcPts[i].x;
    const v = srcPts[i].y;

    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
    b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
    b.push(v);
  }

  const h = solveLinear8(A, b);
  if (!h) return null;
  return [...h, 1];
}

/**
 * Detect the 4 solid black square registration markers in each quadrant of the uploaded image.
 */
export function detectRegistrationCorners(img: HTMLImageElement): {
  corners: CornerPoints;
  autoDetected: boolean;
} {
  const fallback: CornerPoints = {
    topLeft: { ...MARKER_POSITIONS.topLeft },
    topRight: { ...MARKER_POSITIONS.topRight },
    bottomRight: { ...MARKER_POSITIONS.bottomRight },
    bottomLeft: { ...MARKER_POSITIONS.bottomLeft },
  };

  // Downsample for fast fiducial search
  const maxDim = 900;
  const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height));
  const w = Math.max(64, Math.round((img.naturalWidth || img.width) * scale));
  const h = Math.max(64, Math.round((img.naturalHeight || img.height) * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { corners: fallback, autoDetected: false };

  ctx.drawImage(img, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h).data;

  // Binary dark mask for marker detection (markers are solid black, neutral R/G/B)
  const isDarkNeutral = (x: number, y: number): boolean => {
    const idx = (y * w + x) * 4;
    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    const maxDiff = Math.max(Math.abs(r - g), Math.abs(g - b), Math.abs(r - b));
    return lum < 95 && maxDiff < 40;
  };

  const findCornerInRegion = (
    x0: number,
    y0: number,
    x1: number,
    y1: number
  ): VectorPoint | null => {
    const rw = x1 - x0;
    const rh = y1 - y0;
    const visited = new Uint8Array(rw * rh);
    let bestComponent: { cx: number; cy: number; count: number; score: number } | null = null;

    const minArea = Math.max(12, Math.round(w * h * 0.00012));
    const maxArea = Math.round(w * h * 0.006);

    for (let ly = 0; ly < rh; ly++) {
      for (let lx = 0; lx < rw; lx++) {
        const li = ly * rw + lx;
        if (visited[li]) continue;
        if (!isDarkNeutral(x0 + lx, y0 + ly)) continue;

        // BFS flood fill
        const queue: number[] = [lx, ly];
        visited[li] = 1;
        let count = 0;
        let sumX = 0;
        let sumY = 0;
        let minX = lx, maxX = lx, minY = ly, maxY = ly;

        let head = 0;
        while (head < queue.length) {
          const cx = queue[head++];
          const cy = queue[head++];
          count++;
          sumX += x0 + cx;
          sumY += y0 + cy;
          if (cx < minX) minX = cx;
          if (cx > maxX) maxX = cx;
          if (cy < minY) minY = cy;
          if (cy > maxY) maxY = cy;

          const neighbors = [
            [cx + 1, cy],
            [cx - 1, cy],
            [cx, cy + 1],
            [cx, cy - 1],
          ];
          for (const [nx, ny] of neighbors) {
            if (nx < 0 || ny < 0 || nx >= rw || ny >= rh) continue;
            const nli = ny * rw + nx;
            if (visited[nli]) continue;
            if (isDarkNeutral(x0 + nx, y0 + ny)) {
              visited[nli] = 1;
              queue.push(nx, ny);
            }
          }
        }

        if (count < minArea || count > maxArea) continue;
        const bw = maxX - minX + 1;
        const bh = maxY - minY + 1;
        const aspect = Math.min(bw, bh) / Math.max(bw, bh);
        const fillRatio = count / (bw * bh);

        // Fiducial markers are roughly square and dense (> 0.55 fill due to subtle crosshair)
        if (aspect > 0.68 && fillRatio > 0.45 && fillRatio < 0.99) {
          const score = count * aspect * fillRatio;
          if (!bestComponent || score > bestComponent.score) {
            bestComponent = {
              cx: sumX / count / w,
              cy: sumY / count / h,
              count,
              score,
            };
          }
        }
      }
    }

    return bestComponent ? { x: bestComponent.cx, y: bestComponent.cy } : null;
  };

  // Search outer ~22% bands near the 4 corners
  const tl = findCornerInRegion(0, 0, Math.round(w * 0.24), Math.round(h * 0.22));
  const tr = findCornerInRegion(Math.round(w * 0.76), 0, w, Math.round(h * 0.22));
  const br = findCornerInRegion(Math.round(w * 0.76), Math.round(h * 0.78), w, h);
  const bl = findCornerInRegion(0, Math.round(h * 0.78), Math.round(w * 0.24), h);

  if (tl && tr && br && bl) {
    return {
      corners: { topLeft: tl, topRight: tr, bottomRight: br, bottomLeft: bl },
      autoDetected: true,
    };
  }

  return { corners: fallback, autoDetected: false };
}

/**
 * Warp an uploaded image into canonical A4 template coordinates using the 4 corner markers.
 */
export function warpSheetToCanonical(
  img: HTMLImageElement,
  corners: CornerPoints
): HTMLCanvasElement {
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;

  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = srcW;
  srcCanvas.height = srcH;
  const srcCtx = srcCanvas.getContext('2d')!;
  srcCtx.drawImage(img, 0, 0, srcW, srcH);
  const srcData = srcCtx.getImageData(0, 0, srcW, srcH).data;

  const dstW = SHEET_CANONICAL_W;
  const dstH = SHEET_CANONICAL_H;
  const dstCanvas = document.createElement('canvas');
  dstCanvas.width = dstW;
  dstCanvas.height = dstH;
  const dstCtx = dstCanvas.getContext('2d')!;
  const dstImg = dstCtx.createImageData(dstW, dstH);
  const dstData = dstImg.data;

  const srcPts: VectorPoint[] = [
    { x: corners.topLeft.x * srcW, y: corners.topLeft.y * srcH },
    { x: corners.topRight.x * srcW, y: corners.topRight.y * srcH },
    { x: corners.bottomRight.x * srcW, y: corners.bottomRight.y * srcH },
    { x: corners.bottomLeft.x * srcW, y: corners.bottomLeft.y * srcH },
  ];

  const dstPts: VectorPoint[] = [
    { x: MARKER_POSITIONS.topLeft.x * dstW, y: MARKER_POSITIONS.topLeft.y * dstH },
    { x: MARKER_POSITIONS.topRight.x * dstW, y: MARKER_POSITIONS.topRight.y * dstH },
    { x: MARKER_POSITIONS.bottomRight.x * dstW, y: MARKER_POSITIONS.bottomRight.y * dstH },
    { x: MARKER_POSITIONS.bottomLeft.x * dstW, y: MARKER_POSITIONS.bottomLeft.y * dstH },
  ];

  const H = computeHomography(srcPts, dstPts);

  if (!H) {
    dstCtx.drawImage(img, 0, 0, dstW, dstH);
    return dstCanvas;
  }

  const [h0, h1, h2, h3, h4, h5, h6, h7, h8] = H;

  for (let y = 0; y < dstH; y++) {
    const rowOff = y * dstW * 4;
    for (let x = 0; x < dstW; x++) {
      const denom = h6 * x + h7 * y + h8;
      if (Math.abs(denom) < 1e-8) continue;
      const sx = (h0 * x + h1 * y + h2) / denom;
      const sy = (h3 * x + h4 * y + h5) / denom;

      const ix = Math.round(sx);
      const iy = Math.round(sy);
      const outIdx = rowOff + x * 4;

      if (ix >= 0 && ix < srcW && iy >= 0 && iy < srcH) {
        const sIdx = (iy * srcW + ix) * 4;
        dstData[outIdx] = srcData[sIdx];
        dstData[outIdx + 1] = srcData[sIdx + 1];
        dstData[outIdx + 2] = srcData[sIdx + 2];
        dstData[outIdx + 3] = 255;
      } else {
        dstData[outIdx] = 255;
        dstData[outIdx + 1] = 255;
        dstData[outIdx + 2] = 255;
        dstData[outIdx + 3] = 255;
      }
    }
  }

  dstCtx.putImageData(dstImg, 0, 0);
  return dstCanvas;
}

/**
 * Remove isolated 1-pixel specks and fill 1-pixel pinholes inside strokes.
 */
function despeckleMask(mask: Uint8Array, w: number, h: number): Uint8Array {
  const out = new Uint8Array(mask);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      let neighbors = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          if (mask[(y + dy) * w + (x + dx)] === 1) neighbors++;
        }
      }
      if (mask[idx] === 1 && neighbors <= 1) {
        out[idx] = 0;
      }
    }
  }
  return out;
}

export interface ProcessSheetOptions {
  mode: TemplateMode;
  pageIndex: number;
  inkThreshold: number; // 60..220 (default 145)
  smoothness: number; // 0..10 (default 4)
}

export async function processScannedSheet(
  imageUrl: string,
  corners: CornerPoints,
  options: ProcessSheetOptions
): Promise<{
  glyphs: GlyphData[];
  warpedPreviewUrl: string;
}> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.crossOrigin = 'anonymous';
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Error al cargar la imagen escaneada'));
    el.src = imageUrl;
  });

  const canonicalCanvas = warpSheetToCanonical(img, corners);
  const ctx = canonicalCanvas.getContext('2d')!;
  const config = TEMPLATE_CONFIGS[options.mode];
  const pageConfig = config.pages[options.pageIndex];
  if (!pageConfig) {
    return { glyphs: [], warpedPreviewUrl: canonicalCanvas.toDataURL('image/jpeg', 0.85) };
  }

  const { cols, rows } = config;
  const gridW = (GRID_BOUNDS.right - GRID_BOUNDS.left) * SHEET_CANONICAL_W;
  const gridH = (GRID_BOUNDS.bottom - GRID_BOUNDS.top) * SHEET_CANONICAL_H;
  const gapX = CELL_LAYOUT.gapX * SHEET_CANONICAL_W;
  const gapY = CELL_LAYOUT.gapY * SHEET_CANONICAL_H;

  const cellW = (gridW - gapX * (cols - 1)) / cols;
  const cellH = (gridH - gapY * (rows - 1)) / rows;

  const extractedGlyphs: GlyphData[] = [];

  for (let i = 0; i < pageConfig.glyphs.length; i++) {
    const def = pageConfig.glyphs[i];
    const col = i % cols;
    const row = Math.floor(i / cols);

    const cx = GRID_BOUNDS.left * SHEET_CANONICAL_W + col * (cellW + gapX);
    const cy = GRID_BOUNDS.top * SHEET_CANONICAL_H + row * (cellH + gapY);

    // Inset slightly inside cell border so printed cell outline isn't captured
    const padX = Math.max(4, Math.round(cellW * 0.04));
    const drawX = Math.round(cx + padX);
    const drawY = Math.round(cy + cellH * CELL_LAYOUT.drawTopRatio + 3);
    const drawW = Math.round(cellW - padX * 2);
    const drawH = Math.round(cellH * (CELL_LAYOUT.drawBottomRatio - CELL_LAYOUT.drawTopRatio) - 6);

    if (drawW <= 8 || drawH <= 8) continue;

    const imgData = ctx.getImageData(drawX, drawY, drawW, drawH).data;
    const mask = new Uint8Array(drawW * drawH);
    let fgCount = 0;

    for (let p = 0; p < drawW * drawH; p++) {
      const r = imgData[p * 4];
      const g = imgData[p * 4 + 1];
      const b = imgData[p * 4 + 2];

      // Suppress light cyan / sky-blue template guide lines (#93C5FD / #60A5FA / #B8D8E8)
      const isCyanGuide = b > r + 24 && b > 145 && g > 120;
      if (isCyanGuide) {
        mask[p] = 0;
        continue;
      }

      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      if (lum < options.inkThreshold) {
        mask[p] = 1;
        fgCount++;
      }
    }

    // Ignore blank boxes (< 12 pixels of ink)
    if (fgCount < 12) continue;

    const cleaned = despeckleMask(mask, drawW, drawH);
    const glyph = vectorizeMaskToGlyph(
      def.char,
      def.codePoint,
      def.name,
      cleaned,
      drawW,
      drawH,
      {
        smoothness: options.smoothness,
        source: 'scan',
      }
    );

    if (glyph) {
      extractedGlyphs.push(glyph);
    }
  }

  return {
    glyphs: extractedGlyphs,
    warpedPreviewUrl: canonicalCanvas.toDataURL('image/jpeg', 0.85),
  };
}
