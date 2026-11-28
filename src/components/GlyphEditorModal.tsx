import React, { useEffect, useRef, useState } from 'react';
import { Eraser, FileCode2, Pen, RotateCcw, Trash2, X } from 'lucide-react';
import { CELL_LAYOUT } from '../data/glyphSets';
import { GlyphData, GlyphDefinition } from '../types/font';
import { vectorizeMaskToGlyph, vectorizeSvgFileToGlyph } from '../utils/vectorizer';

interface GlyphEditorModalProps {
  glyphDef: GlyphDefinition;
  existingGlyph?: GlyphData;
  onSave: (glyph: GlyphData) => void;
  onClose: () => void;
}

const CANVAS_SIZE = 320;

export function GlyphEditorModal({
  glyphDef,
  existingGlyph,
  onSave,
  onClose,
}: GlyphEditorModalProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const svgInputRef = useRef<HTMLInputElement>(null);
  const isDrawingRef = useRef(false);
  const lastPtRef = useRef<{ x: number; y: number } | null>(null);
  const historyRef = useRef<ImageData[]>([]);

  const [tool, setTool] = useState<'pen' | 'eraser'>('pen');
  const [brushSize, setBrushSize] = useState(16);
  const [lsb, setLsb] = useState(existingGlyph?.leftSideBearing ?? 70);
  const [rsb, setRsb] = useState(existingGlyph?.rightSideBearing ?? 70);
  const [verticalOffset, setVerticalOffset] = useState(existingGlyph?.verticalOffset ?? 0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Initialize canvas with existing vectorized glyph if present
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

    if (existingGlyph?.svgPath) {
      const scale = CANVAS_SIZE / 1000;
      ctx.save();
      ctx.scale(scale, scale);
      ctx.fillStyle = '#111827';
      const path2d = new Path2D(existingGlyph.svgPath);
      ctx.fill(path2d, 'evenodd');
      ctx.restore();
    }

    historyRef.current = [ctx.getImageData(0, 0, CANVAS_SIZE, CANVAS_SIZE)];
  }, [existingGlyph, glyphDef.char]);

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * CANVAS_SIZE,
      y: ((e.clientY - rect.top) / rect.height) * CANVAS_SIZE,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    canvas.setPointerCapture(e.pointerId);
    isDrawingRef.current = true;
    const pt = getCanvasPoint(e);
    lastPtRef.current = pt;

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = tool === 'pen' ? '#111827' : '#FFFFFF';
    ctx.fillStyle = tool === 'pen' ? '#111827' : '#FFFFFF';
    ctx.lineWidth = brushSize;

    ctx.beginPath();
    ctx.arc(pt.x, pt.y, brushSize / 2, 0, Math.PI * 2);
    ctx.fill();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx || !lastPtRef.current) return;

    const pt = getCanvasPoint(e);
    ctx.beginPath();
    ctx.moveTo(lastPtRef.current.x, lastPtRef.current.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
    lastPtRef.current = pt;
  };

  const handlePointerUp = () => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    lastPtRef.current = null;
    const ctx = canvasRef.current?.getContext('2d');
    if (ctx) {
      historyRef.current.push(ctx.getImageData(0, 0, CANVAS_SIZE, CANVAS_SIZE));
      if (historyRef.current.length > 25) historyRef.current.shift();
    }
  };

  const handleUndo = () => {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx || historyRef.current.length <= 1) return;
    historyRef.current.pop();
    const prev = historyRef.current[historyRef.current.length - 1];
    ctx.putImageData(prev, 0, 0);
  };

  const handleClear = () => {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
    historyRef.current.push(ctx.getImageData(0, 0, CANVAS_SIZE, CANVAS_SIZE));
  };

  const handleSaveCanvas = () => {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;

    const imgData = ctx.getImageData(0, 0, CANVAS_SIZE, CANVAS_SIZE).data;
    const mask = new Uint8Array(CANVAS_SIZE * CANVAS_SIZE);
    let count = 0;

    for (let i = 0; i < CANVAS_SIZE * CANVAS_SIZE; i++) {
      const lum = 0.299 * imgData[i * 4] + 0.587 * imgData[i * 4 + 1] + 0.114 * imgData[i * 4 + 2];
      if (lum < 180) {
        mask[i] = 1;
        count++;
      }
    }

    if (count < 12) {
      setErrorMsg('Dibuja algún trazo o importa un archivo SVG antes de guardar.');
      return;
    }

    const result = vectorizeMaskToGlyph(
      glyphDef.char,
      glyphDef.codePoint,
      glyphDef.name,
      mask,
      CANVAS_SIZE,
      CANVAS_SIZE,
      {
        smoothness: 3,
        leftSideBearing: lsb,
        rightSideBearing: rsb,
        verticalOffset,
        source: 'draw',
      }
    );

    if (!result) {
      setErrorMsg('No se pudieron extraer curvas válidas del dibujo.');
      return;
    }

    onSave(result);
    onClose();
  };

  const handleImportSvg = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const result = await vectorizeSvgFileToGlyph(
        glyphDef.char,
        glyphDef.codePoint,
        glyphDef.name,
        text,
        3
      );
      if (result) {
        onSave(result);
        onClose();
      } else {
        setErrorMsg('El archivo SVG está vacío o no contiene formas visibles.');
      }
    } catch {
      setErrorMsg('No se pudo procesar el archivo SVG.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/50 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl border border-neutral-200 bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-neutral-200 pb-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-neutral-100 font-display text-xl font-semibold text-neutral-950">
              {glyphDef.char}
            </span>
            <div>
              <h3 className="text-base font-semibold text-neutral-950">
                Editor de glifo «{glyphDef.char}»
              </h3>
              <p className="font-mono-tabular text-xs text-neutral-500">
                U+{glyphDef.codePoint.toString(16).toUpperCase().padStart(4, '0')} · {glyphDef.name}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar editor"
            className="rounded-lg p-2 text-neutral-500 hover:bg-neutral-100 hover:text-neutral-950 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-6 md:grid-cols-12">
          {/* Interactive Drawing Canvas */}
          <div className="md:col-span-7 flex flex-col items-center">
            <div className="relative w-full max-w-[320px] aspect-square rounded-xl border border-neutral-300 bg-white overflow-hidden select-none touch-none">
              <canvas
                ref={canvasRef}
                width={CANVAS_SIZE}
                height={CANVAS_SIZE}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                className="block h-full w-full cursor-crosshair"
              />
              {/* Non-interactive Metric Guide Lines */}
              <div
                className="pointer-events-none absolute inset-x-0 border-t border-dashed border-sky-300"
                style={{ top: `${CELL_LAYOUT.ascenderNorm * 100}%` }}
              >
                <span className="ml-2 text-[10px] text-sky-500">Ascendente</span>
              </div>
              <div
                className="pointer-events-none absolute inset-x-0 border-t border-dashed border-sky-300"
                style={{ top: `${CELL_LAYOUT.xHeightNorm * 100}%` }}
              >
                <span className="ml-2 text-[10px] text-sky-500">Altura x</span>
              </div>
              <div
                className="pointer-events-none absolute inset-x-0 border-t border-sky-500"
                style={{ top: `${CELL_LAYOUT.baselineNorm * 100}%` }}
              >
                <span className="ml-2 text-[10px] font-medium text-sky-600">Línea base</span>
              </div>
              <div
                className="pointer-events-none absolute inset-x-0 border-t border-dashed border-sky-300"
                style={{ top: `${CELL_LAYOUT.descenderNorm * 100}%` }}
              />
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => setTool('pen')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                  tool === 'pen'
                    ? 'bg-neutral-950 text-white'
                    : 'border border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50'
                }`}
              >
                <Pen className="h-3.5 w-3.5" />
                <span>Pincel</span>
              </button>
              <button
                type="button"
                onClick={() => setTool('eraser')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                  tool === 'eraser'
                    ? 'bg-neutral-950 text-white'
                    : 'border border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50'
                }`}
              >
                <Eraser className="h-3.5 w-3.5" />
                <span>Borrador</span>
              </button>
              <button
                type="button"
                onClick={handleUndo}
                className="inline-flex items-center gap-1 rounded-lg border border-neutral-200 bg-white px-2.5 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-50 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Deshacer</span>
              </button>
              <button
                type="button"
                onClick={handleClear}
                className="inline-flex items-center gap-1 rounded-lg border border-neutral-200 bg-white px-2.5 py-1.5 text-xs font-medium text-neutral-700 hover:text-red-600 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Limpiar</span>
              </button>
            </div>
          </div>

          {/* Metrics & SVG Import Column */}
          <div className="md:col-span-5 flex flex-col justify-between space-y-5">
            <div className="space-y-4">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <label htmlFor="brush-size" className="font-medium text-neutral-700">
                    Grosor del trazo
                  </label>
                  <span className="font-mono-tabular text-neutral-600">{brushSize}px</span>
                </div>
                <input
                  id="brush-size"
                  type="range"
                  min={4}
                  max={36}
                  value={brushSize}
                  onChange={(e) => setBrushSize(Number(e.target.value))}
                  className="w-full accent-[#1D4ED8]"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <label htmlFor="lsb-range" className="font-medium text-neutral-700">
                    Margen izquierdo (LSB)
                  </label>
                  <span className="font-mono-tabular text-neutral-600">{lsb}</span>
                </div>
                <input
                  id="lsb-range"
                  type="range"
                  min={0}
                  max={200}
                  value={lsb}
                  onChange={(e) => setLsb(Number(e.target.value))}
                  className="w-full accent-[#1D4ED8]"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <label htmlFor="rsb-range" className="font-medium text-neutral-700">
                    Margen derecho (RSB)
                  </label>
                  <span className="font-mono-tabular text-neutral-600">{rsb}</span>
                </div>
                <input
                  id="rsb-range"
                  type="range"
                  min={0}
                  max={200}
                  value={rsb}
                  onChange={(e) => setRsb(Number(e.target.value))}
                  className="w-full accent-[#1D4ED8]"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <label htmlFor="voff-range" className="font-medium text-neutral-700">
                    Desplazamiento vertical
                  </label>
                  <span className="font-mono-tabular text-neutral-600">{verticalOffset}</span>
                </div>
                <input
                  id="voff-range"
                  type="range"
                  min={-150}
                  max={150}
                  value={verticalOffset}
                  onChange={(e) => setVerticalOffset(Number(e.target.value))}
                  className="w-full accent-[#1D4ED8]"
                />
              </div>

              <div className="border-t border-neutral-200 pt-4">
                <input
                  ref={svgInputRef}
                  type="file"
                  accept=".svg,image/svg+xml"
                  className="hidden"
                  onChange={handleImportSvg}
                />
                <button
                  type="button"
                  onClick={() => svgInputRef.current?.click()}
                  className="flex w-full items-center justify-center gap-2 rounded-lg border border-neutral-300 bg-[#FAFAFA] px-3 py-2 text-xs font-semibold text-neutral-800 hover:bg-neutral-100 transition-colors cursor-pointer"
                >
                  <FileCode2 className="h-4 w-4 text-[#1D4ED8]" />
                  <span>Importar archivo .SVG</span>
                </button>
              </div>
            </div>

            {errorMsg && (
              <p className="text-xs font-medium text-red-600">{errorMsg}</p>
            )}

            <div className="flex items-center justify-end gap-3 border-t border-neutral-200 pt-4">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-neutral-300 bg-white px-4 py-2 text-xs font-semibold text-neutral-700 hover:bg-neutral-50 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSaveCanvas}
                className="rounded-lg bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF] cursor-pointer"
              >
                Guardar glifo
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
