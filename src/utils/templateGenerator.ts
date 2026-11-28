import { jsPDF } from 'jspdf';
import {
  CELL_LAYOUT,
  GRID_BOUNDS,
  MARKER_POSITIONS,
  MARKER_SIZE_NORM,
  SHEET_CANONICAL_H,
  SHEET_CANONICAL_W,
  TEMPLATE_CONFIGS,
} from '../data/glyphSets';
import { TemplateMode } from '../types/font';

function renderTemplatePageToCanvas(mode: TemplateMode, pageIndex: number): HTMLCanvasElement {
  const config = TEMPLATE_CONFIGS[mode];
  const page = config.pages[pageIndex];
  const W = SHEET_CANONICAL_W;
  const H = SHEET_CANONICAL_H;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  // Paper white background
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, W, H);

  // 4 solid black square registration markers with tiny white crosshairs
  const markerW = Math.round(MARKER_SIZE_NORM * W);
  const corners = [
    MARKER_POSITIONS.topLeft,
    MARKER_POSITIONS.topRight,
    MARKER_POSITIONS.bottomRight,
    MARKER_POSITIONS.bottomLeft,
  ];
  for (const pt of corners) {
    const mx = Math.round(pt.x * W - markerW / 2);
    const my = Math.round(pt.y * H - markerW / 2);
    ctx.fillStyle = '#0B0F19';
    ctx.fillRect(mx, my, markerW, markerW);

    // Subtle center registration crosshair in white
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2;
    const cx = Math.round(pt.x * W);
    const cy = Math.round(pt.y * H);
    ctx.beginPath();
    ctx.moveTo(cx - 6, cy);
    ctx.lineTo(cx + 6, cy);
    ctx.moveTo(cx, cy - 6);
    ctx.lineTo(cx, cy + 6);
    ctx.stroke();
  }

  // Header typography inside upper margin
  const headerLeft = Math.round(GRID_BOUNDS.left * W);
  const headerRight = Math.round(GRID_BOUNDS.right * W);

  ctx.fillStyle = '#111827';
  ctx.font = 'bold 34px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.textBaseline = 'top';
  ctx.fillText('FontMaker · Plantilla de Glifos', headerLeft, Math.round(0.044 * H));

  ctx.fillStyle = '#4B5563';
  ctx.font = '22px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText(page.title, headerLeft, Math.round(0.068 * H));

  ctx.fillStyle = '#6B7280';
  ctx.font = '18px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText(
    'Escribe con tinta negra o rotulador oscuro dentro de cada casilla · No tapes las 4 marcas negras de las esquinas',
    headerLeft,
    Math.round(0.090 * H)
  );

  // Subtle divider line above grid
  ctx.strokeStyle = '#E5E7EB';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(headerLeft, Math.round(0.114 * H));
  ctx.lineTo(headerRight, Math.round(0.114 * H));
  ctx.stroke();

  // Grid cells
  const { cols, rows } = config;
  const gridW = (GRID_BOUNDS.right - GRID_BOUNDS.left) * W;
  const gridH = (GRID_BOUNDS.bottom - GRID_BOUNDS.top) * H;
  const gapX = CELL_LAYOUT.gapX * W;
  const gapY = CELL_LAYOUT.gapY * H;

  const cellW = (gridW - gapX * (cols - 1)) / cols;
  const cellH = (gridH - gapY * (rows - 1)) / rows;

  for (let i = 0; i < page.glyphs.length; i++) {
    const def = page.glyphs[i];
    const col = i % cols;
    const row = Math.floor(i / cols);

    const cx = GRID_BOUNDS.left * W + col * (cellW + gapX);
    const cy = GRID_BOUNDS.top * H + row * (cellH + gapY);

    // Outer cyan-gray cell border (ignored by scanner threshold + cyan filter)
    ctx.strokeStyle = '#93C5FD';
    ctx.lineWidth = 2;
    ctx.strokeRect(cx, cy, cellW, cellH);

    // Top label band
    const labelH = cellH * CELL_LAYOUT.labelBandRatio;
    ctx.fillStyle = '#EFF6FF';
    ctx.fillRect(cx + 1, cy + 1, cellW - 2, labelH);

    ctx.strokeStyle = '#BFDBFE';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx, cy + labelH);
    ctx.lineTo(cx + cellW, cy + labelH);
    ctx.stroke();

    // Reference character in top-left of band
    ctx.fillStyle = '#1E3A8A';
    ctx.font = `bold ${Math.round(labelH * 0.62)}px "Plus Jakarta Sans", Arial, sans-serif`;
    ctx.textBaseline = 'middle';
    ctx.fillText(def.char, cx + 12, cy + labelH / 2 + 1);

    // Unicode code in top-right (muted cyan-blue)
    ctx.fillStyle = '#60A5FA';
    ctx.font = `${Math.round(labelH * 0.34)}px monospace`;
    ctx.textAlign = 'right';
    ctx.fillText(
      `U+${def.codePoint.toString(16).toUpperCase().padStart(4, '0')}`,
      cx + cellW - 10,
      cy + labelH / 2 + 1
    );
    ctx.textAlign = 'left';

    // Drawing zone guide lines (in light cyan so scanner ignores them automatically)
    const drawTop = cy + cellH * CELL_LAYOUT.drawTopRatio;
    const drawH = cellH * (CELL_LAYOUT.drawBottomRatio - CELL_LAYOUT.drawTopRatio);

    const ascY = drawTop + drawH * CELL_LAYOUT.ascenderNorm;
    const xhY = drawTop + drawH * CELL_LAYOUT.xHeightNorm;
    const baseY = drawTop + drawH * CELL_LAYOUT.baselineNorm;
    const descY = drawTop + drawH * CELL_LAYOUT.descenderNorm;

    // Dashed ascender, x-height, descender
    ctx.save();
    ctx.strokeStyle = '#93C5FD';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 6]);
    for (const gy of [ascY, xhY, descY]) {
      ctx.beginPath();
      ctx.moveTo(cx + 4, gy);
      ctx.lineTo(cx + cellW - 4, gy);
      ctx.stroke();
    }
    ctx.restore();

    // Solid baseline guide
    ctx.strokeStyle = '#60A5FA';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx + 4, baseY);
    ctx.lineTo(cx + cellW - 4, baseY);
    ctx.stroke();
  }

  // Footer note
  ctx.fillStyle = '#6B7280';
  ctx.font = '18px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    'Sube una foto nítida o escaneo de esta hoja en FontMaker para generar tu archivo .OTF',
    headerLeft,
    Math.round(0.952 * H)
  );

  return canvas;
}

export function downloadTemplatePng(mode: TemplateMode, pageIndex: number): void {
  const canvas = renderTemplatePageToCanvas(mode, pageIndex);
  const url = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.href = url;
  link.download = `plantilla-fontmaker-${mode}-hoja-${pageIndex + 1}.png`;
  link.click();
}

export function downloadTemplatePdf(mode: TemplateMode): void {
  const config = TEMPLATE_CONFIGS[mode];
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageW = 210;
  const pageH = 297;

  config.pages.forEach((page, idx) => {
    if (idx > 0) pdf.addPage('a4', 'portrait');

    // Registration corner squares (solid black)
    const markerMm = MARKER_SIZE_NORM * pageW;
    const markers = [
      MARKER_POSITIONS.topLeft,
      MARKER_POSITIONS.topRight,
      MARKER_POSITIONS.bottomRight,
      MARKER_POSITIONS.bottomLeft,
    ];
    for (const pt of markers) {
      const mx = pt.x * pageW - markerMm / 2;
      const my = pt.y * pageH - markerMm / 2;
      pdf.setFillColor(11, 15, 25);
      pdf.rect(mx, my, markerMm, markerMm, 'F');
      pdf.setDrawColor(255, 255, 255);
      pdf.setLineWidth(0.25);
      pdf.line(pt.x * pageW - 0.8, pt.y * pageH, pt.x * pageW + 0.8, pt.y * pageH);
      pdf.line(pt.x * pageW, pt.y * pageH - 0.8, pt.x * pageW, pt.y * pageH + 0.8);
    }

    const headerLeft = GRID_BOUNDS.left * pageW;
    const headerRight = GRID_BOUNDS.right * pageW;

    pdf.setTextColor(17, 24, 39);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(14);
    pdf.text('FontMaker - Plantilla de Glifos', headerLeft, 15);

    pdf.setTextColor(75, 85, 99);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(9.5);
    pdf.text(page.title, headerLeft, 21.5);

    pdf.setTextColor(107, 114, 128);
    pdf.setFontSize(8);
    pdf.text(
      'Escribe con rotulador o boligrafo negro dentro de cada casilla. No tapes las 4 marcas negras de las esquinas.',
      headerLeft,
      27.5
    );

    pdf.setDrawColor(229, 231, 235);
    pdf.setLineWidth(0.3);
    pdf.line(headerLeft, 33.5, headerRight, 33.5);

    const { cols, rows } = config;
    const gridW = (GRID_BOUNDS.right - GRID_BOUNDS.left) * pageW;
    const gridH = (GRID_BOUNDS.bottom - GRID_BOUNDS.top) * pageH;
    const gapX = CELL_LAYOUT.gapX * pageW;
    const gapY = CELL_LAYOUT.gapY * pageH;

    const cellW = (gridW - gapX * (cols - 1)) / cols;
    const cellH = (gridH - gapY * (rows - 1)) / rows;

    for (let i = 0; i < page.glyphs.length; i++) {
      const def = page.glyphs[i];
      const col = i % cols;
      const row = Math.floor(i / cols);

      const cx = GRID_BOUNDS.left * pageW + col * (cellW + gapX);
      const cy = GRID_BOUNDS.top * pageH + row * (cellH + gapY);

      const labelH = cellH * CELL_LAYOUT.labelBandRatio;

      // Label band background
      pdf.setFillColor(239, 246, 255);
      pdf.rect(cx, cy, cellW, labelH, 'F');

      // Cell border (cyan)
      pdf.setDrawColor(147, 197, 253);
      pdf.setLineWidth(0.28);
      pdf.rect(cx, cy, cellW, cellH, 'S');
      pdf.line(cx, cy + labelH, cx + cellW, cy + labelH);

      // Reference char
      pdf.setTextColor(30, 58, 138);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(mode === 'full' ? 10 : 8.5);
      pdf.text(def.char, cx + 1.8, cy + labelH * 0.72);

      // Unicode code
      pdf.setTextColor(96, 165, 250);
      pdf.setFont('courier', 'normal');
      pdf.setFontSize(5.5);
      pdf.text(
        `U+${def.codePoint.toString(16).toUpperCase().padStart(4, '0')}`,
        cx + cellW - 1.5,
        cy + labelH * 0.68,
        { align: 'right' }
      );

      // Guide lines inside drawing zone
      const drawTop = cy + cellH * CELL_LAYOUT.drawTopRatio;
      const drawH = cellH * (CELL_LAYOUT.drawBottomRatio - CELL_LAYOUT.drawTopRatio);

      const ascY = drawTop + drawH * CELL_LAYOUT.ascenderNorm;
      const xhY = drawTop + drawH * CELL_LAYOUT.xHeightNorm;
      const baseY = drawTop + drawH * CELL_LAYOUT.baselineNorm;
      const descY = drawTop + drawH * CELL_LAYOUT.descenderNorm;

      pdf.setDrawColor(147, 197, 253);
      pdf.setLineWidth(0.2);
      pdf.setLineDashPattern([1, 1], 0);
      pdf.line(cx + 0.6, ascY, cx + cellW - 0.6, ascY);
      pdf.line(cx + 0.6, xhY, cx + cellW - 0.6, xhY);
      pdf.line(cx + 0.6, descY, cx + cellW - 0.6, descY);

      pdf.setLineDashPattern([], 0);
      pdf.setDrawColor(96, 165, 250);
      pdf.setLineWidth(0.32);
      pdf.line(cx + 0.6, baseY, cx + cellW - 0.6, baseY);
    }

    pdf.setTextColor(107, 114, 128);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8);
    pdf.text(
      'Sube una foto nitida o escaneo de esta hoja en FontMaker para generar tu archivo .OTF',
      headerLeft,
      0.955 * pageH
    );
  });

  pdf.save(`plantilla-fontmaker-${mode}.pdf`);
}

/**
 * Generate a realistic filled-in template image in-browser so visitors can immediately
 * test the entire scan detection -> perspective calibration -> vectorization -> OTF pipeline.
 */
export function generateSampleFilledPage(mode: TemplateMode, pageIndex: number): {
  dataUrl: string;
  fileName: string;
} {
  const canvas = renderTemplatePageToCanvas(mode, pageIndex);
  const ctx = canvas.getContext('2d')!;
  const config = TEMPLATE_CONFIGS[mode];
  const page = config.pages[pageIndex];

  const W = SHEET_CANONICAL_W;
  const H = SHEET_CANONICAL_H;
  const { cols, rows } = config;
  const gridW = (GRID_BOUNDS.right - GRID_BOUNDS.left) * W;
  const gridH = (GRID_BOUNDS.bottom - GRID_BOUNDS.top) * H;
  const gapX = CELL_LAYOUT.gapX * W;
  const gapY = CELL_LAYOUT.gapY * H;
  const cellW = (gridW - gapX * (cols - 1)) / cols;
  const cellH = (gridH - gapY * (rows - 1)) / rows;

  ctx.fillStyle = '#111827';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  for (let i = 0; i < page.glyphs.length; i++) {
    const def = page.glyphs[i];
    const col = i % cols;
    const row = Math.floor(i / cols);

    const cx = GRID_BOUNDS.left * W + col * (cellW + gapX);
    const cy = GRID_BOUNDS.top * H + row * (cellH + gapY);
    const drawTop = cy + cellH * CELL_LAYOUT.drawTopRatio;
    const drawH = cellH * (CELL_LAYOUT.drawBottomRatio - CELL_LAYOUT.drawTopRatio);
    const baseY = drawTop + drawH * CELL_LAYOUT.baselineNorm;

    // Slight organic rotation & scale variation per glyph to mimic natural hand lettering
    const seed = def.codePoint * 17 + i * 31;
    const angle = (((seed % 11) - 5) * 0.012);
    const dx = ((seed % 7) - 3) * 0.8;

    ctx.save();
    ctx.translate(cx + cellW / 2 + dx, baseY);
    ctx.rotate(angle);
    ctx.font = `italic 600 ${Math.round(drawH * 0.66)}px "Fraunces", Georgia, serif`;
    ctx.fillStyle = '#0F172A';
    ctx.fillText(def.char, 0, 0);
    ctx.restore();
  }

  return {
    dataUrl: canvas.toDataURL('image/png'),
    fileName: `ejemplo-relleno-${mode}-hoja-${pageIndex + 1}.png`,
  };
}
