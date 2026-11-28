import { GlyphDefinition, TemplateGridConfig, TemplateMode } from '../types/font';

const UPPERCASE_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
const LOWERCASE_CHARS = 'abcdefghijklmnopqrstuvwxyz'.split('');
const NUMBER_CHARS = '0123456789'.split('');

const SPANISH_EXTRA_PAGE1: Array<{ char: string; name: string }> = [
  { char: '.', name: 'period' },
  { char: ',', name: 'comma' },
  { char: '!', name: 'exclam' },
  { char: '?', name: 'question' },
  { char: '¿', name: 'questiondown' },
  { char: '¡', name: 'exclamdown' },
];

const SPANISH_EXTRA_PAGE2: Array<{ char: string; name: string }> = [
  { char: 'Ñ', name: 'Ntilde' },
  { char: 'ñ', name: 'ntilde' },
  { char: 'á', name: 'aacute' },
  { char: 'é', name: 'eacute' },
  { char: 'í', name: 'iacute' },
  { char: 'ó', name: 'oacute' },
  { char: 'ú', name: 'uacute' },
  { char: 'ü', name: 'udieresis' },
  { char: 'Á', name: 'Aacute' },
  { char: 'É', name: 'Eacute' },
  { char: 'Í', name: 'Iacute' },
  { char: 'Ó', name: 'Oacute' },
  { char: 'Ú', name: 'Uacute' },
  { char: '-', name: 'hyphen' },
  { char: ':', name: 'colon' },
  { char: ';', name: 'semicolon' },
];

function makeGlyph(char: string, category: GlyphDefinition['category'], customName?: string): GlyphDefinition {
  const codePoint = char.codePointAt(0) ?? 32;
  const fallbackName =
    category === 'numbers'
      ? ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'][Number(char)] ?? `uni${codePoint.toString(16).toUpperCase()}`
      : /^[A-Za-z]$/.test(char)
        ? char
        : `uni${codePoint.toString(16).toUpperCase().padStart(4, '0')}`;

  return {
    char,
    codePoint,
    name: customName ?? fallbackName,
    category,
  };
}

export const ALL_GLYPHS: GlyphDefinition[] = [
  ...UPPERCASE_CHARS.map((c) => makeGlyph(c, 'uppercase')),
  ...LOWERCASE_CHARS.map((c) => makeGlyph(c, 'lowercase')),
  ...NUMBER_CHARS.map((c) => makeGlyph(c, 'numbers')),
  ...SPANISH_EXTRA_PAGE1.map((item) => makeGlyph(item.char, 'spanish', item.name)),
  ...SPANISH_EXTRA_PAGE2.map((item) => makeGlyph(item.char, 'spanish', item.name)),
];

export const TEMPLATE_CONFIGS: Record<TemplateMode, TemplateGridConfig> = {
  full: {
    mode: 'full',
    pageCount: 2,
    cols: 6,
    rows: 7,
    pages: [
      {
        pageIndex: 0,
        title: 'Hoja 1 de 2 · Mayúsculas, Números y Signos',
        subtitle: '42 casillas amplias · Escribe con rotulador o bolígrafo oscuro sin salirte del recuadro',
        glyphs: [
          ...UPPERCASE_CHARS.map((c) => makeGlyph(c, 'uppercase')),
          ...NUMBER_CHARS.map((c) => makeGlyph(c, 'numbers')),
          ...SPANISH_EXTRA_PAGE1.map((item) => makeGlyph(item.char, 'spanish', item.name)),
        ],
      },
      {
        pageIndex: 1,
        title: 'Hoja 2 de 2 · Minúsculas, Ñ y Tildes',
        subtitle: '42 casillas amplias · Respeta la línea base azul y las guías de ascendente y descendente',
        glyphs: [
          ...LOWERCASE_CHARS.map((c) => makeGlyph(c, 'lowercase')),
          ...SPANISH_EXTRA_PAGE2.map((item) => makeGlyph(item.char, 'spanish', item.name)),
        ],
      },
    ],
  },
  quick: {
    mode: 'quick',
    pageCount: 1,
    cols: 7,
    rows: 9,
    pages: [
      {
        pageIndex: 0,
        title: 'Plantilla Rápida · Alfabeto Completo y Números',
        subtitle: '63 glifos en una sola hoja A4 · Ideal para pruebas rápidas',
        glyphs: [
          ...UPPERCASE_CHARS.map((c) => makeGlyph(c, 'uppercase')),
          ...LOWERCASE_CHARS.map((c) => makeGlyph(c, 'lowercase')),
          ...NUMBER_CHARS.map((c) => makeGlyph(c, 'numbers')),
          makeGlyph('ñ', 'spanish', 'ntilde'),
        ],
      },
    ],
  },
};

// Canonical A4 page layout constants (normalized 0..1)
export const SHEET_CANONICAL_W = 1654; // 200 DPI A4 width
export const SHEET_CANONICAL_H = 2339; // 200 DPI A4 height

// Centers of the 4 black registration squares
export const MARKER_POSITIONS = {
  topLeft: { x: 0.055, y: 0.048 },
  topRight: { x: 0.945, y: 0.048 },
  bottomRight: { x: 0.945, y: 0.952 },
  bottomLeft: { x: 0.055, y: 0.952 },
};

export const MARKER_SIZE_NORM = 0.024;

export const GRID_BOUNDS = {
  left: 0.075,
  right: 0.925,
  top: 0.132,
  bottom: 0.922,
};

export const CELL_LAYOUT = {
  gapX: 0.008,
  gapY: 0.008,
  labelBandRatio: 0.19, // Top 19% of cell holds reference char
  drawTopRatio: 0.20, // Drawing zone starts at 20%
  drawBottomRatio: 0.97, // Drawing zone ends at 97%
  // Inside drawing zone (0..1):
  ascenderNorm: 0.06, // y = +740
  xHeightNorm: 0.30, // y = +500
  baselineNorm: 0.80, // y = 0
  descenderNorm: 0.97, // y = -170
};
