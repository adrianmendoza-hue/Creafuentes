export type GlyphCategory = 'uppercase' | 'lowercase' | 'numbers' | 'spanish';

export type TemplateMode = 'full' | 'quick';

export interface GlyphDefinition {
  char: string;
  codePoint: number;
  name: string;
  category: GlyphCategory;
}

export interface VectorPoint {
  x: number;
  y: number;
}

export type PathCommand =
  | { type: 'M'; x: number; y: number }
  | { type: 'L'; x: number; y: number }
  | { type: 'Q'; x1: number; y1: number; x: number; y: number }
  | { type: 'Z' };

export interface GlyphData {
  char: string;
  codePoint: number;
  name: string;
  commands: PathCommand[];
  svgPath: string; // In OpenType viewBox normalized or SVG preview space (0..1000 width, 0..1000 height Y-down)
  advanceWidth: number;
  leftSideBearing: number;
  rightSideBearing: number;
  verticalOffset: number;
  source: 'scan' | 'draw' | 'svg' | 'sample';
  updatedAt: number;
}

export interface FontMetadata {
  familyName: string;
  styleName: string;
  designer: string;
  letterSpacing: number;
  spaceWidth: number;
  ascender: number;
  descender: number;
}

export interface TemplateGridConfig {
  mode: TemplateMode;
  pageCount: number;
  cols: number;
  rows: number;
  pages: {
    pageIndex: number;
    title: string;
    subtitle: string;
    glyphs: GlyphDefinition[];
  }[];
}

export interface CornerPoints {
  topLeft: VectorPoint;
  topRight: VectorPoint;
  bottomRight: VectorPoint;
  bottomLeft: VectorPoint;
}

export interface UploadedScanPage {
  id: string;
  fileName: string;
  imageUrl: string;
  width: number;
  height: number;
  targetPageIndex: number;
  corners: CornerPoints; // Normalized 0..1 coordinates on the uploaded image
  autoDetected: boolean;
}
