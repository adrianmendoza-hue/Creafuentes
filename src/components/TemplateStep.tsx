import { useState } from 'react';
import { ArrowRight, Check, Download, FileImage, FileText } from 'lucide-react';
import { TEMPLATE_CONFIGS } from '../data/glyphSets';
import { TemplateMode } from '../types/font';
import { downloadTemplatePdf, downloadTemplatePng } from '../utils/templateGenerator';

interface TemplateStepProps {
  mode: TemplateMode;
  onModeChange: (mode: TemplateMode) => void;
  onContinueToScan: () => void;
}

export function TemplateStep({
  mode,
  onModeChange,
  onContinueToScan,
}: TemplateStepProps) {
  const [previewPage, setPreviewPage] = useState(0);
  const config = TEMPLATE_CONFIGS[mode];
  const activePageIdx = Math.min(previewPage, config.pages.length - 1);
  const activePage = config.pages[activePageIdx];

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
      <div className="lg:col-span-5 flex flex-col justify-between gap-6">
        <div>
          <h3 className="text-xl font-semibold text-neutral-950">
            Elige y descarga tu plantilla de glifos
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-neutral-600">
            Imprime la hoja en papel blanco tamaño A4 o ábrela como imagen PNG en tu tableta para
            dibujar directamente encima. Las líneas guía cian desaparecen automáticamente al
            escanear.
          </p>

          <div className="mt-6 space-y-3">
            <button
              type="button"
              onClick={() => {
                onModeChange('full');
                setPreviewPage(0);
              }}
              className={`w-full rounded-xl border p-4 text-left transition-colors cursor-pointer ${
                mode === 'full'
                  ? 'border-[#1D4ED8] bg-[#EFF6FF]/60'
                  : 'border-neutral-200 bg-white hover:border-neutral-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-neutral-950">
                  Plantilla Completa · 84 glifos (2 hojas A4)
                </span>
                {mode === 'full' && (
                  <Check className="h-4 w-4 text-[#1D4ED8] shrink-0" />
                )}
              </div>
              <p className="mt-1 text-xs text-neutral-600">
                Casillas grandes y cómodas. Incluye A–Z, a–z, 0–9, Ñ, ñ, vocales con tilde (á, é,
                í, ó, ú, ü) y signos (¿ ¡ ! ? . , - : ;).
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                onModeChange('quick');
                setPreviewPage(0);
              }}
              className={`w-full rounded-xl border p-4 text-left transition-colors cursor-pointer ${
                mode === 'quick'
                  ? 'border-[#1D4ED8] bg-[#EFF6FF]/60'
                  : 'border-neutral-200 bg-white hover:border-neutral-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-neutral-950">
                  Plantilla Rápida · 63 glifos (1 hoja A4)
                </span>
                {mode === 'quick' && (
                  <Check className="h-4 w-4 text-[#1D4ED8] shrink-0" />
                )}
              </div>
              <p className="mt-1 text-xs text-neutral-600">
                Todo el alfabeto (A–Z, a–z), números (0–9) y la ñ en una sola hoja para crear una
                fuente en pocos minutos.
              </p>
            </button>
          </div>

          <div className="mt-6 rounded-xl border border-neutral-200 bg-[#FAFAFA] p-4">
            <p className="text-xs font-semibold text-neutral-800">
              Consejos para una detección perfecta
            </p>
            <ul className="mt-2 space-y-1.5 text-xs text-neutral-600 list-disc pl-4">
              <li>Usa rotulador negro de punta media (0.7–1.2 mm) o tinta oscura uniforme.</li>
              <li>Apoya las letras sobre la línea base azul continua y respeta las líneas discontinuas.</li>
              <li>Al fotografiar, procura que se vean los 4 cuadros negros de las esquinas.</li>
            </ul>
          </div>
        </div>

        <div className="space-y-3 border-t border-neutral-200 pt-5">
          <button
            type="button"
            onClick={() => downloadTemplatePdf(mode)}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#1D4ED8] px-4 py-3 text-sm font-semibold text-white hover:bg-[#1E40AF] transition-colors cursor-pointer"
          >
            <FileText className="h-4 w-4" />
            <span>
              Descargar Plantilla PDF ({config.pageCount === 2 ? '2 hojas A4' : '1 hoja A4'})
            </span>
          </button>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {config.pages.map((p) => (
              <button
                key={p.pageIndex}
                type="button"
                onClick={() => downloadTemplatePng(mode, p.pageIndex)}
                className="flex items-center justify-center gap-2 rounded-lg border border-neutral-300 bg-white px-3 py-2.5 text-xs font-semibold text-neutral-800 hover:bg-neutral-50 transition-colors cursor-pointer"
              >
                <FileImage className="h-3.5 w-3.5 text-neutral-500" />
                <span>
                  {config.pageCount > 1
                    ? `Descargar PNG Hoja ${p.pageIndex + 1}`
                    : 'Descargar Imagen PNG'}
                </span>
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onContinueToScan}
            className="flex w-full items-center justify-center gap-1.5 pt-2 text-sm font-semibold text-[#1D4ED8] hover:underline underline-offset-4 cursor-pointer"
          >
            <span>¿Ya rellenaste la plantilla? Sube el escaneo</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Live Scaled Sheet Preview */}
      <div className="lg:col-span-7 flex flex-col">
        <div className="flex items-center justify-between gap-4 mb-3">
          <p className="text-xs font-medium text-neutral-500">
            Vista previa fiel de la hoja imprimible (formato A4)
          </p>
          {config.pages.length > 1 && (
            <div className="flex items-center gap-1 rounded-lg bg-neutral-100 p-1">
              {config.pages.map((p) => (
                <button
                  key={p.pageIndex}
                  type="button"
                  onClick={() => setPreviewPage(p.pageIndex)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    activePageIdx === p.pageIndex
                      ? 'bg-white text-neutral-950 shadow-sm'
                      : 'text-neutral-600 hover:text-neutral-950'
                  }`}
                >
                  Hoja {p.pageIndex + 1}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-neutral-200 bg-neutral-100 p-4 sm:p-6 flex items-center justify-center">
          <div className="relative w-full max-w-[440px] aspect-[210/297] rounded bg-white shadow-sm border border-neutral-200 p-5 flex flex-col justify-between select-none">
            {/* 4 Corner Registration Markers */}
            <div className="absolute top-2.5 left-2.5 h-2.5 w-2.5 bg-neutral-950" />
            <div className="absolute top-2.5 right-2.5 h-2.5 w-2.5 bg-neutral-950" />
            <div className="absolute bottom-2.5 left-2.5 h-2.5 w-2.5 bg-neutral-950" />
            <div className="absolute bottom-2.5 right-2.5 h-2.5 w-2.5 bg-neutral-950" />

            <div className="px-2 pt-1 pb-2 border-b border-neutral-200">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[11px] font-bold text-neutral-950">
                  FontMaker · Plantilla de Glifos
                </span>
                <span className="font-mono-tabular text-[9px] text-neutral-500">
                  A4 · {activePage.glyphs.length} glifos
                </span>
              </div>
              <p className="text-[9px] text-neutral-600 truncate mt-0.5">
                {activePage.title}
              </p>
            </div>

            <div
              className="grid gap-1 my-2 flex-1 px-1"
              style={{
                gridTemplateColumns: `repeat(${config.cols}, minmax(0, 1fr))`,
                gridTemplateRows: `repeat(${config.rows}, minmax(0, 1fr))`,
              }}
            >
              {activePage.glyphs.map((g) => (
                <div
                  key={g.codePoint}
                  className="relative flex flex-col border border-sky-300 bg-white overflow-hidden"
                >
                  <div className="flex items-center justify-between bg-sky-50 px-1 py-0.5 border-b border-sky-200">
                    <span className="text-[9px] font-bold text-blue-900 leading-none">
                      {g.char}
                    </span>
                  </div>
                  <div className="relative flex-1">
                    <div
                      className="absolute inset-x-0 border-t border-dashed border-sky-200"
                      style={{ top: '30%' }}
                    />
                    <div
                      className="absolute inset-x-0 border-t border-sky-400"
                      style={{ top: '80%' }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="px-2 pt-1 flex items-center justify-between text-[8px] text-neutral-400">
              <span>Mantén visibles las 4 marcas negras</span>
              <button
                type="button"
                onClick={() => downloadTemplatePdf(mode)}
                className="inline-flex items-center gap-1 font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
              >
                <Download className="h-2.5 w-2.5" />
                <span>PDF</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
