import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  RefreshCw,
  ScanLine,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { MARKER_POSITIONS, TEMPLATE_CONFIGS } from '../data/glyphSets';
import {
  CornerPoints,
  GlyphData,
  TemplateMode,
  UploadedScanPage,
} from '../types/font';
import { detectRegistrationCorners, processScannedSheet } from '../utils/scanner';
import { generateSampleFilledPage } from '../utils/templateGenerator';

interface ScanProcessorProps {
  mode: TemplateMode;
  onGlyphsExtracted: (glyphs: GlyphData[], replaceMode?: boolean) => void;
  onGoToExport: () => void;
}

type CornerKey = keyof CornerPoints;

export function ScanProcessor({
  mode,
  onGlyphsExtracted,
  onGoToExport,
}: ScanProcessorProps) {
  const [uploads, setUploads] = useState<UploadedScanPage[]>([]);
  const [activeUploadId, setActiveUploadId] = useState<string | null>(null);
  const [inkThreshold, setInkThreshold] = useState(145);
  const [smoothness, setSmoothness] = useState(4);
  const [isProcessing, setIsProcessing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [draggedCorner, setDraggedCorner] = useState<CornerKey | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const canvasOverlayRef = useRef<HTMLDivElement>(null);

  const config = TEMPLATE_CONFIGS[mode];
  const activeUpload = uploads.find((u) => u.id === activeUploadId) ?? uploads[0] ?? null;

  const loadImageFiles = async (files: FileList | File[]) => {
    const fileArr = Array.from(files).filter((f) => f.type.startsWith('image/'));
    if (fileArr.length === 0) return;

    const newUploads: UploadedScanPage[] = [];
    for (let i = 0; i < fileArr.length; i++) {
      const file = fileArr[i];
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('No se pudo leer la imagen'));
        reader.readAsDataURL(file);
      });

      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Imagen no válida'));
        el.src = dataUrl;
      });

      const { corners, autoDetected } = detectRegistrationCorners(img);
      const guessedPageIndex = Math.min(uploads.length + i, config.pages.length - 1);

      newUploads.push({
        id: `${Date.now()}-${i}-${Math.random().toString(36).slice(2, 7)}`,
        fileName: file.name,
        imageUrl: dataUrl,
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        targetPageIndex: guessedPageIndex,
        corners,
        autoDetected,
      });
    }

    setUploads((prev) => [...prev, ...newUploads]);
    if (newUploads[0]) {
      setActiveUploadId(newUploads[0].id);
    }
    setStatusMessage(
      `${newUploads.length} ${newUploads.length === 1 ? 'hoja cargada' : 'hojas cargadas'}. Revisa los marcadores de las esquinas y pulsa "Detectar y vectorizar glifos".`
    );
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingFile(false);
    if (e.dataTransfer.files?.length) {
      void loadImageFiles(e.dataTransfer.files);
    }
  };

  const handleLoadSample = async () => {
    setIsProcessing(true);
    setStatusMessage('Generando y procesando plantillas rellenas de ejemplo...');
    try {
      const generatedUploads: UploadedScanPage[] = [];
      let totalExtracted = 0;

      for (const page of config.pages) {
        const sample = generateSampleFilledPage(mode, page.pageIndex);
        const corners: CornerPoints = {
          topLeft: { ...MARKER_POSITIONS.topLeft },
          topRight: { ...MARKER_POSITIONS.topRight },
          bottomRight: { ...MARKER_POSITIONS.bottomRight },
          bottomLeft: { ...MARKER_POSITIONS.bottomLeft },
        };

        generatedUploads.push({
          id: `sample-${mode}-${page.pageIndex}-${Date.now()}`,
          fileName: sample.fileName,
          imageUrl: sample.dataUrl,
          width: 1654,
          height: 2339,
          targetPageIndex: page.pageIndex,
          corners,
          autoDetected: true,
        });

        const result = await processScannedSheet(sample.dataUrl, corners, {
          mode,
          pageIndex: page.pageIndex,
          inkThreshold,
          smoothness,
        });
        totalExtracted += result.glyphs.length;
        onGlyphsExtracted(result.glyphs);
      }

      setUploads(generatedUploads);
      setActiveUploadId(generatedUploads[0]?.id ?? null);
      setStatusMessage(
        `¡Listo! Se detectaron y vectorizaron ${totalExtracted} glifos de la plantilla de ejemplo. Ya puedes probar y descargar el archivo .OTF.`
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const handleProcessAllUploads = async () => {
    if (uploads.length === 0) return;
    setIsProcessing(true);
    setStatusMessage('Alineando perspectiva y vectorizando trazos...');
    try {
      let totalExtracted = 0;
      for (const item of uploads) {
        const safePageIndex = Math.min(item.targetPageIndex, config.pages.length - 1);
        const result = await processScannedSheet(item.imageUrl, item.corners, {
          mode,
          pageIndex: safePageIndex,
          inkThreshold,
          smoothness,
        });
        totalExtracted += result.glyphs.length;
        onGlyphsExtracted(result.glyphs);
      }
      setStatusMessage(
        `Vectorización completada: ${totalExtracted} glifos extraídos correctamente. Revisa la cuadrícula inferior o pasa al paso .OTF.`
      );
    } catch {
      setStatusMessage('No se pudo procesar alguna de las imágenes. Verifica los marcadores e inténtalo de nuevo.');
    } finally {
      setIsProcessing(false);
    }
  };

  // Interactive corner dragging on the uploaded scan preview
  useEffect(() => {
    if (!draggedCorner || !activeUpload) return;

    const handlePointerMove = (e: PointerEvent) => {
      const container = canvasOverlayRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      const nx = Math.max(0.01, Math.min(0.99, (e.clientX - rect.left) / rect.width));
      const ny = Math.max(0.01, Math.min(0.99, (e.clientY - rect.top) / rect.height));

      setUploads((prev) =>
        prev.map((u) =>
          u.id === activeUpload.id
            ? {
                ...u,
                corners: {
                  ...u.corners,
                  [draggedCorner]: { x: nx, y: ny },
                },
              }
            : u
        )
      );
    };

    const handlePointerUp = () => {
      setDraggedCorner(null);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [draggedCorner, activeUpload]);

  const cornerLabels: { key: CornerKey; label: string }[] = [
    { key: 'topLeft', label: 'Sup. Izq.' },
    { key: 'topRight', label: 'Sup. Der.' },
    { key: 'bottomRight', label: 'Inf. Der.' },
    { key: 'bottomLeft', label: 'Inf. Izq.' },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Upload & Controls Column */}
        <div className="lg:col-span-5 space-y-5">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDraggingFile(true);
            }}
            onDragLeave={() => setIsDraggingFile(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
            }}
            className={`rounded-xl border-2 border-dashed p-6 text-center transition-colors cursor-pointer ${
              isDraggingFile
                ? 'border-[#1D4ED8] bg-[#EFF6FF]'
                : 'border-neutral-300 bg-[#FAFAFA] hover:border-neutral-400 hover:bg-neutral-100/60'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.length) {
                  void loadImageFiles(e.target.files);
                  e.target.value = '';
                }
              }}
            />
            <Upload className="mx-auto h-7 w-7 text-[#1D4ED8]" />
            <p className="mt-3 text-sm font-semibold text-neutral-950">
              Sube tus plantillas escaneadas o fotografiadas
            </p>
            <p className="mt-1 text-xs text-neutral-600">
              Arrastra archivos PNG, JPG o WebP aquí, o haz clic para seleccionarlos
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-neutral-200 bg-white p-4">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-neutral-900">
                ¿Quieres probar sin imprimir ahora?
              </p>
              <p className="text-xs text-neutral-500">
                Carga una hoja rellena de demostración y vectorízala al instante.
              </p>
            </div>
            <button
              type="button"
              onClick={handleLoadSample}
              disabled={isProcessing}
              className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs font-semibold text-neutral-800 hover:bg-neutral-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#1D4ED8]" />
              <span>Cargar hoja de ejemplo</span>
            </button>
          </div>

          {/* Calibration Sliders */}
          <div className="rounded-xl border border-neutral-200 bg-white p-4 space-y-4">
            <p className="text-xs font-semibold text-neutral-900">
              Ajustes de detección y vectorización
            </p>

            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <label htmlFor="ink-threshold" className="font-medium text-neutral-700">
                  Umbral de tinta (contraste de papel)
                </label>
                <span className="font-mono-tabular text-neutral-600">{inkThreshold}</span>
              </div>
              <input
                id="ink-threshold"
                type="range"
                min={60}
                max={215}
                value={inkThreshold}
                onChange={(e) => setInkThreshold(Number(e.target.value))}
                className="w-full accent-[#1D4ED8] cursor-pointer"
              />
              <div className="flex justify-between text-[11px] text-neutral-400 mt-0.5">
                <span>Solo tinta muy oscura</span>
                <span>Tinta suave / lápiz</span>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <label htmlFor="curve-smoothness" className="font-medium text-neutral-700">
                  Suavizado de curvas Bézier
                </label>
                <span className="font-mono-tabular text-neutral-600">{smoothness}</span>
              </div>
              <input
                id="curve-smoothness"
                type="range"
                min={0}
                max={8}
                value={smoothness}
                onChange={(e) => setSmoothness(Number(e.target.value))}
                className="w-full accent-[#1D4ED8] cursor-pointer"
              />
              <div className="flex justify-between text-[11px] text-neutral-400 mt-0.5">
                <span>Trazo literal</span>
                <span>Curvas muy fluidas</span>
              </div>
            </div>
          </div>

          {/* Uploaded Pages List */}
          {uploads.length > 0 && (
            <div className="rounded-xl border border-neutral-200 bg-white p-4 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-neutral-900">
                  Hojas subidas ({uploads.length})
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setUploads([]);
                    setActiveUploadId(null);
                    setStatusMessage(null);
                  }}
                  className="text-xs font-medium text-neutral-500 hover:text-red-600 cursor-pointer"
                >
                  Limpiar lista
                </button>
              </div>

              <div className="space-y-2">
                {uploads.map((item) => (
                  <div
                    key={item.id}
                    onClick={() => setActiveUploadId(item.id)}
                    className={`flex items-center justify-between gap-3 rounded-lg border p-2.5 transition-colors cursor-pointer ${
                      activeUpload?.id === item.id
                        ? 'border-[#1D4ED8] bg-[#EFF6FF]/50'
                        : 'border-neutral-200 hover:bg-neutral-50'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-neutral-900">
                        {item.fileName}
                      </p>
                      <p className="text-[11px] text-neutral-500">
                        {item.autoDetected
                          ? 'Marcadores detectados automáticamente'
                          : 'Alineación estándar · Arrastra las esquinas'}
                      </p>
                    </div>

                    <select
                      value={item.targetPageIndex}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setUploads((prev) =>
                          prev.map((u) =>
                            u.id === item.id ? { ...u, targetPageIndex: val } : u
                          )
                        );
                      }}
                      className="rounded border border-neutral-300 bg-white px-2 py-1 text-xs font-medium text-neutral-800"
                    >
                      {config.pages.map((p) => (
                        <option key={p.pageIndex} value={p.pageIndex}>
                          Hoja {p.pageIndex + 1}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      aria-label="Eliminar hoja"
                      onClick={(e) => {
                        e.stopPropagation();
                        setUploads((prev) => prev.filter((u) => u.id !== item.id));
                      }}
                      className="p-1 text-neutral-400 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={handleProcessAllUploads}
                disabled={isProcessing}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#1D4ED8] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1E40AF] transition-colors cursor-pointer disabled:opacity-50"
              >
                {isProcessing ? (
                  <RefreshCw className="h-4 w-4 animate-spin" />
                ) : (
                  <ScanLine className="h-4 w-4" />
                )}
                <span>
                  {isProcessing ? 'Procesando glifos...' : 'Detectar y vectorizar glifos'}
                </span>
              </button>
            </div>
          )}

          {statusMessage && (
            <div className="flex items-start justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50/70 p-3.5 text-xs text-blue-950">
              <div className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 text-[#1D4ED8] shrink-0 mt-0.5" />
                <p className="leading-relaxed">{statusMessage}</p>
              </div>
              <button
                type="button"
                onClick={onGoToExport}
                className="font-semibold text-[#1D4ED8] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                Ver .OTF →
              </button>
            </div>
          )}
        </div>

        {/* Interactive Corner Alignment Preview */}
        <div className="lg:col-span-7">
          <div className="rounded-xl border border-neutral-200 bg-neutral-100 p-4 sm:p-5 h-full flex flex-col">
            <div className="flex items-center justify-between gap-2 mb-3">
              <p className="text-xs font-medium text-neutral-600">
                Calibración de las 4 esquinas de registro
              </p>
              {activeUpload && (
                <button
                  type="button"
                  onClick={() => {
                    setUploads((prev) =>
                      prev.map((u) =>
                        u.id === activeUpload.id
                          ? {
                              ...u,
                              corners: {
                                topLeft: { ...MARKER_POSITIONS.topLeft },
                                topRight: { ...MARKER_POSITIONS.topRight },
                                bottomRight: { ...MARKER_POSITIONS.bottomRight },
                                bottomLeft: { ...MARKER_POSITIONS.bottomLeft },
                              },
                            }
                          : u
                      )
                    );
                  }}
                  className="text-xs font-medium text-[#1D4ED8] hover:underline cursor-pointer"
                >
                  Restablecer esquinas
                </button>
              )}
            </div>

            {activeUpload ? (
              <div className="flex-1 flex items-center justify-center">
                <div
                  ref={canvasOverlayRef}
                  className="relative w-full max-w-[420px] select-none rounded border border-neutral-300 bg-white overflow-hidden shadow-sm"
                >
                  <img
                    src={activeUpload.imageUrl}
                    alt={activeUpload.fileName}
                    referrerPolicy="no-referrer"
                    className="block w-full h-auto pointer-events-none"
                  />

                  {/* Perspective quad overlay */}
                  <svg
                    viewBox="0 0 100 100"
                    preserveAspectRatio="none"
                    className="pointer-events-none absolute inset-0 h-full w-full"
                  >
                    <polygon
                      points={`${activeUpload.corners.topLeft.x * 100},${activeUpload.corners.topLeft.y * 100} ${activeUpload.corners.topRight.x * 100},${activeUpload.corners.topRight.y * 100} ${activeUpload.corners.bottomRight.x * 100},${activeUpload.corners.bottomRight.y * 100} ${activeUpload.corners.bottomLeft.x * 100},${activeUpload.corners.bottomLeft.y * 100}`}
                      fill="rgba(29, 78, 216, 0.06)"
                      stroke="#1D4ED8"
                      strokeWidth="0.45"
                      strokeDasharray="1.5 1"
                    />
                  </svg>

                  {/* 4 Draggable Corner Handles */}
                  {cornerLabels.map(({ key, label }) => {
                    const pt = activeUpload.corners[key];
                    return (
                      <button
                        key={key}
                        type="button"
                        title={`Ajustar esquina ${label}`}
                        onPointerDown={(e) => {
                          e.preventDefault();
                          setDraggedCorner(key);
                        }}
                        style={{
                          left: `${pt.x * 100}%`,
                          top: `${pt.y * 100}%`,
                        }}
                        className="absolute -translate-x-1/2 -translate-y-1/2 h-6 w-6 rounded-full border-2 border-white bg-[#1D4ED8] shadow-md cursor-grab active:cursor-grabbing focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950"
                      >
                        <span className="sr-only">Ajustar {label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="flex-1 min-h-[340px] rounded-lg border border-dashed border-neutral-300 bg-white/70 flex flex-col items-center justify-center p-8 text-center">
                <ScanLine className="h-8 w-8 text-neutral-400" />
                <p className="mt-3 text-sm font-medium text-neutral-700">
                  Ninguna hoja escaneada todavía
                </p>
                <p className="mt-1 max-w-sm text-xs text-neutral-500">
                  Sube tu foto o escaneo a la izquierda, o haz clic en "Cargar hoja de ejemplo"
                  para ver cómo se alinean las 4 marcas negras y se recortan los glifos.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
