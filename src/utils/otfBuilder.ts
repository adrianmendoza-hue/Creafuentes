import opentype from 'opentype.js';
import { FontMetadata, GlyphData, PathCommand } from '../types/font';

function buildOpenTypePath(commands: PathCommand[], letterSpacing: number): opentype.Path {
  const path = new opentype.Path();
  let currX = 0;
  let currY = 0;
  const shiftX = Math.round(letterSpacing / 2);

  for (const cmd of commands) {
    if (cmd.type === 'M') {
      currX = cmd.x + shiftX;
      currY = cmd.y;
      path.moveTo(currX, currY);
    } else if (cmd.type === 'L') {
      currX = cmd.x + shiftX;
      currY = cmd.y;
      path.lineTo(currX, currY);
    } else if (cmd.type === 'Q') {
      // Exact quadratic-to-cubic Bezier degree elevation for CFF (.otf) compatibility
      const x1 = cmd.x1 + shiftX;
      const y1 = cmd.y1;
      const x2 = cmd.x + shiftX;
      const y2 = cmd.y;

      const cx1 = Math.round(currX + (2 / 3) * (x1 - currX));
      const cy1 = Math.round(currY + (2 / 3) * (y1 - currY));
      const cx2 = Math.round(x2 + (2 / 3) * (x1 - x2));
      const cy2 = Math.round(y2 + (2 / 3) * (y1 - y2));

      path.curveTo(cx1, cy1, cx2, cy2, x2, y2);
      currX = x2;
      currY = y2;
    } else if (cmd.type === 'Z') {
      path.close();
    }
  }

  return path;
}

export function buildOpenTypeFont(
  glyphMap: Record<string, GlyphData>,
  metadata: FontMetadata
): opentype.Font {
  const unitsPerEm = 1000;
  const ascender = metadata.ascender || 800;
  const descender = metadata.descender || -200;

  // .notdef glyph (required as index 0 by OpenType specification)
  const notdefPath = new opentype.Path();
  notdefPath.moveTo(100, 0);
  notdefPath.lineTo(100, 700);
  notdefPath.lineTo(500, 700);
  notdefPath.lineTo(500, 0);
  notdefPath.close();
  notdefPath.moveTo(160, 60);
  notdefPath.lineTo(440, 60);
  notdefPath.lineTo(440, 640);
  notdefPath.lineTo(160, 640);
  notdefPath.close();

  const notdefGlyph = new opentype.Glyph({
    name: '.notdef',
    unicode: 0,
    advanceWidth: 600,
    path: notdefPath,
  });

  const spaceGlyph = new opentype.Glyph({
    name: 'space',
    unicode: 32,
    advanceWidth: Math.max(150, metadata.spaceWidth || 320),
    path: new opentype.Path(),
  });

  const glyphs: opentype.Glyph[] = [notdefGlyph, spaceGlyph];

  const entries = Object.values(glyphMap).sort((a, b) => a.codePoint - b.codePoint);
  for (const g of entries) {
    if (g.codePoint === 32 || g.commands.length === 0) continue;
    const path = buildOpenTypePath(g.commands, metadata.letterSpacing || 0);
    const adv = Math.max(120, Math.round(g.advanceWidth + (metadata.letterSpacing || 0)));

    glyphs.push(
      new opentype.Glyph({
        name: g.name || `uni${g.codePoint.toString(16).toUpperCase()}`,
        unicode: g.codePoint,
        advanceWidth: adv,
        path,
      })
    );
  }

  const safeFamily = (metadata.familyName || 'MiTipografia').trim() || 'MiTipografia';
  const safeStyle = (metadata.styleName || 'Regular').trim() || 'Regular';
  const safePostScriptName =
    `${safeFamily}-${safeStyle}`
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^A-Za-z0-9-]/g, '') || 'MiTipografia-Regular';

  const font = new opentype.Font({
    familyName: safeFamily,
    styleName: safeStyle,
    postScriptName: safePostScriptName,
    designer: (metadata.designer || '').trim() || undefined,
    copyright: 'Creada con FontMaker',
    unitsPerEm,
    ascender,
    descender,
    glyphs,
  });

  return font;
}

export function fontToArrayBuffer(font: opentype.Font): ArrayBuffer {
  return font.toArrayBuffer();
}

export function downloadOtfFile(font: opentype.Font, fileName: string): void {
  const buffer = font.toArrayBuffer();
  const blob = new Blob([buffer], { type: 'font/otf' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  const cleanName = fileName.replace(/[^a-zA-Z0-9_-]+/g, '-').toLowerCase() || 'mi-fuente';
  link.download = `${cleanName}.otf`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function generateFontFaceCss(familyName: string, fileName: string): string {
  const cleanName = fileName.replace(/[^a-zA-Z0-9_-]+/g, '-').toLowerCase() || 'mi-fuente';
  return `@font-face {\n  font-family: '${familyName || 'MiTipografia'}';\n  src: url('./${cleanName}.otf') format('opentype');\n  font-weight: normal;\n  font-style: normal;\n  font-display: swap;\n}`;
}
