import { GlyphData, PathCommand, VectorPoint } from '../types/font';

interface TraceLoop {
  points: VectorPoint[];
  area: number; // positive = CW in Y-down (outer), negative = CCW in Y-down (hole)
}

/**
 * Trace closed contours around foreground pixels (1) in a binary mask.
 * Uses directed pixel-corner boundary edges so outer contours are CW in Y-down
 * (which becomes CCW in OpenType Y-up) and inner holes are CCW in Y-down
 * (which becomes CW in OpenType Y-up).
 */
export function traceBinaryContours(mask: Uint8Array, width: number, height: number): TraceLoop[] {
  const isFg = (x: number, y: number): boolean => {
    if (x < 0 || y < 0 || x >= width || y >= height) return false;
    return mask[y * width + x] === 1;
  };

  // Encode directed unit edges from vertex (vx, vy) in 4 directions:
  // dir 0: right (dx=1, dy=0)
  // dir 1: down  (dx=0, dy=1)
  // dir 2: left  (dx=-1, dy=0)
  // dir 3: up    (dx=0, dy=-1)
  const stride = width + 1;
  const edgeMap = new Map<number, number[]>(); // vertexKey -> list of outgoing dirs

  const addEdge = (vx: number, vy: number, dir: number) => {
    const key = vy * stride + vx;
    const arr = edgeMap.get(key);
    if (arr) {
      arr.push(dir);
    } else {
      edgeMap.set(key, [dir]);
    }
  };

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!isFg(x, y)) continue;
      // Top edge: (x, y) -> (x+1, y) if top neighbor is bg
      if (!isFg(x, y - 1)) addEdge(x, y, 0);
      // Right edge: (x+1, y) -> (x+1, y+1) if right neighbor is bg
      if (!isFg(x + 1, y)) addEdge(x + 1, y, 1);
      // Bottom edge: (x+1, y+1) -> (x, y+1) if bottom neighbor is bg
      if (!isFg(x, y + 1)) addEdge(x + 1, y + 1, 2);
      // Left edge: (x, y+1) -> (x, y) if left neighbor is bg
      if (!isFg(x - 1, y)) addEdge(x, y + 1, 3);
    }
  }

  const dx = [1, 0, -1, 0];
  const dy = [0, 1, 0, -1];
  const visited = new Set<number>(); // (key << 2) | dir
  const loops: TraceLoop[] = [];

  for (const [startKey, dirs] of edgeMap.entries()) {
    for (const startDir of dirs) {
      const startEdgeId = (startKey << 2) | startDir;
      if (visited.has(startEdgeId)) continue;

      const rawPts: VectorPoint[] = [];
      let currKey = startKey;
      let currDir = startDir;
      let safety = 0;
      const maxSteps = (width + 1) * (height + 1) * 4;

      while (safety++ < maxSteps) {
        const edgeId = (currKey << 2) | currDir;
        if (visited.has(edgeId)) break;
        visited.add(edgeId);

        const vx = currKey % stride;
        const vy = Math.floor(currKey / stride);
        rawPts.push({ x: vx, y: vy });

        const nx = vx + dx[currDir];
        const ny = vy + dy[currDir];
        const nextKey = ny * stride + nx;
        const nextDirs = edgeMap.get(nextKey);
        if (!nextDirs || nextDirs.length === 0) break;

        // Pick turn that hugs foreground on the right side (prefer right turn, then straight, then left)
        const preferredOrder = [
          (currDir + 1) % 4, // right turn
          currDir,           // straight
          (currDir + 3) % 4, // left turn
          (currDir + 2) % 4, // u-turn fallback
        ];

        let chosenDir = -1;
        for (const cand of preferredOrder) {
          if (nextDirs.includes(cand) && !visited.has((nextKey << 2) | cand)) {
            chosenDir = cand;
            break;
          }
        }

        if (chosenDir === -1) {
          // Check if we completed the loop back to startEdgeId
          if (nextKey === startKey && nextDirs.includes(startDir)) {
            break;
          }
          break;
        }

        currKey = nextKey;
        currDir = chosenDir;
      }

      if (rawPts.length >= 4) {
        // Compute signed area in Y-down space
        let area2 = 0;
        for (let i = 0; i < rawPts.length; i++) {
          const p1 = rawPts[i];
          const p2 = rawPts[(i + 1) % rawPts.length];
          area2 += p1.x * p2.y - p2.x * p1.y;
        }
        // Filter tiny specks (< 6 px^2)
        if (Math.abs(area2) >= 12) {
          loops.push({ points: rawPts, area: area2 / 2 });
        }
      }
    }
  }

  return loops;
}

function removeCollinearPoints(pts: VectorPoint[]): VectorPoint[] {
  if (pts.length <= 3) return pts;
  const out: VectorPoint[] = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const prev = pts[(i - 1 + n) % n];
    const curr = pts[i];
    const next = pts[(i + 1) % n];
    const cross = (curr.x - prev.x) * (next.y - curr.y) - (curr.y - prev.y) * (next.x - curr.x);
    if (Math.abs(cross) > 1e-6) {
      out.push(curr);
    }
  }
  return out.length >= 3 ? out : pts;
}

function perpendicularDistance(pt: VectorPoint, a: VectorPoint, b: VectorPoint): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(pt.x - a.x, pt.y - a.y);
  const t = Math.max(0, Math.min(1, ((pt.x - a.x) * dx + (pt.y - a.y) * dy) / lenSq));
  return Math.hypot(pt.x - (a.x + t * dx), pt.y - (a.y + t * dy));
}

function rdpOpen(pts: VectorPoint[], epsilon: number): VectorPoint[] {
  if (pts.length <= 2) return pts;
  let maxDist = 0;
  let maxIdx = 0;
  const end = pts.length - 1;
  for (let i = 1; i < end; i++) {
    const d = perpendicularDistance(pts[i], pts[0], pts[end]);
    if (d > maxDist) {
      maxDist = d;
      maxIdx = i;
    }
  }
  if (maxDist > epsilon) {
    const left = rdpOpen(pts.slice(0, maxIdx + 1), epsilon);
    const right = rdpOpen(pts.slice(maxIdx), epsilon);
    return left.slice(0, -1).concat(right);
  }
  return [pts[0], pts[end]];
}

function simplifyClosedPolygon(pts: VectorPoint[], epsilon: number): VectorPoint[] {
  if (pts.length <= 4) return pts;
  // Find two farthest points to split the closed ring into two open chains
  let bestIdx = 0;
  let maxD = -1;
  for (let i = 1; i < pts.length; i++) {
    const d = (pts[i].x - pts[0].x) ** 2 + (pts[i].y - pts[0].y) ** 2;
    if (d > maxD) {
      maxD = d;
      bestIdx = i;
    }
  }
  const chain1 = rdpOpen(pts.slice(0, bestIdx + 1), epsilon);
  const chain2 = rdpOpen(pts.slice(bestIdx).concat([pts[0]]), epsilon);
  const merged = chain1.slice(0, -1).concat(chain2.slice(0, -1));
  return merged.length >= 3 ? merged : pts;
}

/**
 * Light Chaikin smoothing to round out 1px pixel stair-steps before RDP simplification
 */
function chaikinSmoothClosed(pts: VectorPoint[], iterations: number): VectorPoint[] {
  let curr = pts;
  for (let iter = 0; iter < iterations; iter++) {
    const next: VectorPoint[] = [];
    const n = curr.length;
    for (let i = 0; i < n; i++) {
      const p0 = curr[i];
      const p1 = curr[(i + 1) % n];
      next.push({ x: 0.75 * p0.x + 0.25 * p1.x, y: 0.75 * p0.y + 0.25 * p1.y });
      next.push({ x: 0.25 * p0.x + 0.75 * p1.x, y: 0.25 * p0.y + 0.75 * p1.y });
    }
    curr = next;
  }
  return curr;
}

/**
 * Convert an array of OpenType Y-up PathCommands to an SVG path string in 1000x1000 Y-down box
 * (where y_svg = 800 - y_ot).
 */
export function commandsToSvgPreviewPath(commands: PathCommand[]): string {
  const parts: string[] = [];
  const toSvgY = (otY: number) => Math.round((800 - otY) * 10) / 10;
  const r = (v: number) => Math.round(v * 10) / 10;

  for (const cmd of commands) {
    if (cmd.type === 'M') {
      parts.push(`M${r(cmd.x)} ${toSvgY(cmd.y)}`);
    } else if (cmd.type === 'L') {
      parts.push(`L${r(cmd.x)} ${toSvgY(cmd.y)}`);
    } else if (cmd.type === 'Q') {
      parts.push(`Q${r(cmd.x1)} ${toSvgY(cmd.y1)} ${r(cmd.x)} ${toSvgY(cmd.y)}`);
    } else if (cmd.type === 'Z') {
      parts.push('Z');
    }
  }
  return parts.join(' ');
}

export interface VectorizeOptions {
  smoothness?: number; // 0..10 (default 4)
  leftSideBearing?: number;
  rightSideBearing?: number;
  verticalOffset?: number;
  source?: GlyphData['source'];
}

/**
 * Vectorize a binary mask representing a glyph's drawing zone (height maps to 1000 OT units: y=+800..-200).
 */
export function vectorizeMaskToGlyph(
  char: string,
  codePoint: number,
  name: string,
  mask: Uint8Array,
  width: number,
  height: number,
  options: VectorizeOptions = {}
): GlyphData | null {
  const loops = traceBinaryContours(mask, width, height);
  if (loops.length === 0) return null;

  const smoothness = options.smoothness ?? 4;
  const epsilonPx = 0.6 + smoothness * 0.35;
  const chaikinIters = smoothness >= 2 ? 1 : 0;

  const otScaleY = 1000 / height;
  const otScaleX = otScaleY; // preserve 1:1 pixel aspect ratio

  // Transform contours into OpenType coordinate space (temporarily unshifted in X)
  const otLoops: { pts: VectorPoint[]; isOuter: boolean }[] = [];
  let minOtX = Infinity;
  let maxOtX = -Infinity;

  for (const loop of loops) {
    let pts = removeCollinearPoints(loop.points);
    if (chaikinIters > 0 && pts.length < 4000) {
      pts = chaikinSmoothClosed(pts, chaikinIters);
    }
    pts = simplifyClosedPolygon(pts, epsilonPx);
    if (pts.length < 3) continue;

    const converted = pts.map((p) => {
      const otX = p.x * otScaleX;
      const otY = 800 - p.y * otScaleY + (options.verticalOffset ?? 0);
      if (otX < minOtX) minOtX = otX;
      if (otX > maxOtX) maxOtX = otX;
      return { x: otX, y: otY };
    });

    // Check signed area in Y-up space
    let areaUp = 0;
    for (let i = 0; i < converted.length; i++) {
      const a = converted[i];
      const b = converted[(i + 1) % converted.length];
      areaUp += a.x * b.y - b.x * a.y;
    }

    // In Y-down screen space, outer loop had positive area; flipping Y makes it negative?
    // Wait: (x * (-y)) flips sign, so CW in Y-down becomes CCW (areaUp > 0) in Y-up!
    otLoops.push({ pts: converted, isOuter: loop.area > 0 });
  }

  if (otLoops.length === 0 || !isFinite(minOtX)) return null;

  // Punctuation heuristic: small marks like . , : ; - shouldn't take huge side bearings
  const isNarrowPunctuation = ['.', ',', ':', ';', '!', '¡', "'", '"', 'i', 'l'].includes(char);
  const lsb = options.leftSideBearing ?? (isNarrowPunctuation ? 55 : 70);
  const rsb = options.rightSideBearing ?? (isNarrowPunctuation ? 55 : 70);

  const shiftX = lsb - minOtX;
  const glyphWidth = Math.max(120, Math.round(maxOtX - minOtX));
  const advanceWidth = Math.round(lsb + glyphWidth + rsb);

  const commands: PathCommand[] = [];

  for (const { pts, isOuter } of otLoops) {
    const shifted = pts.map((p) => ({
      x: Math.round(p.x + shiftX),
      y: Math.round(p.y),
    }));

    // Enforce winding in OpenType Y-up space:
    // Outer contour -> CCW (area > 0), Inner hole -> CW (area < 0)
    let area = 0;
    for (let i = 0; i < shifted.length; i++) {
      const a = shifted[i];
      const b = shifted[(i + 1) % shifted.length];
      area += a.x * b.y - b.x * a.y;
    }
    if ((isOuter && area < 0) || (!isOuter && area > 0)) {
      shifted.reverse();
    }

    const n = shifted.length;
    if (n < 3) continue;

    if (smoothness >= 1) {
      // Midpoint quadratic Bezier curve fitting for fluid calligraphic strokes
      const startMidX = Math.round((shifted[n - 1].x + shifted[0].x) / 2);
      const startMidY = Math.round((shifted[n - 1].y + shifted[0].y) / 2);
      commands.push({ type: 'M', x: startMidX, y: startMidY });

      for (let i = 0; i < n; i++) {
        const ctrl = shifted[i];
        const next = shifted[(i + 1) % n];
        const midX = Math.round((ctrl.x + next.x) / 2);
        const midY = Math.round((ctrl.y + next.y) / 2);
        commands.push({ type: 'Q', x1: ctrl.x, y1: ctrl.y, x: midX, y: midY });
      }
      commands.push({ type: 'Z' });
    } else {
      commands.push({ type: 'M', x: shifted[0].x, y: shifted[0].y });
      for (let i = 1; i < n; i++) {
        commands.push({ type: 'L', x: shifted[i].x, y: shifted[i].y });
      }
      commands.push({ type: 'Z' });
    }
  }

  if (commands.length === 0) return null;

  return {
    char,
    codePoint,
    name,
    commands,
    svgPath: commandsToSvgPreviewPath(commands),
    advanceWidth,
    leftSideBearing: lsb,
    rightSideBearing: rsb,
    verticalOffset: options.verticalOffset ?? 0,
    source: options.source ?? 'scan',
    updatedAt: Date.now(),
  };
}

/**
 * Rasterize an arbitrary uploaded SVG string onto an offscreen canvas and vectorize it cleanly
 * into OpenType units. This supports complex SVG primitives (<path>, <rect>, <circle>, transforms).
 */
export async function vectorizeSvgFileToGlyph(
  char: string,
  codePoint: number,
  name: string,
  svgText: string,
  smoothness = 3
): Promise<GlyphData | null> {
  const size = 240;
  const blob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('No se pudo leer el archivo SVG'));
      el.src = url;
    });

    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, size, size);
    const pad = 16;
    const drawSize = size - pad * 2;
    const aspect = img.width && img.height ? img.width / img.height : 1;
    let dw = drawSize;
    let dh = drawSize;
    if (aspect > 1) dh = drawSize / aspect;
    else dw = drawSize * aspect;
    ctx.drawImage(img, (size - dw) / 2, (size - dh) / 2, dw, dh);

    const data = ctx.getImageData(0, 0, size, size).data;
    const mask = new Uint8Array(size * size);
    for (let i = 0; i < size * size; i++) {
      const lum = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2];
      mask[i] = lum < 200 ? 1 : 0;
    }

    return vectorizeMaskToGlyph(char, codePoint, name, mask, size, size, {
      smoothness,
      source: 'svg',
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}
