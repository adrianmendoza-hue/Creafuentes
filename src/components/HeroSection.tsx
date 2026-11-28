import { useState } from 'react';
import { ArrowRight, Download } from 'lucide-react';

interface HeroSectionProps {
  onGoToStudio: (step: 'template' | 'scan' | 'export') => void;
  onDownloadQuickPdf: () => void;
}

const SPECIMEN_SAMPLES = [
  {
    char: 'A',
    label: 'Mayúscula · U+0041',
    handPath:
      'M 34 156 L 78 36 L 124 156 M 48 116 L 108 116',
    vectorPath:
      'M 78 28 L 130 160 L 112 160 L 98 122 L 56 122 L 42 160 L 26 160 Z M 78 58 L 61 106 L 93 106 Z',
    nodes: [
      { x: 78, y: 28 },
      { x: 130, y: 160 },
      { x: 98, y: 122 },
      { x: 56, y: 122 },
      { x: 26, y: 160 },
      { x: 78, y: 58 },
    ],
  },
  {
    char: 'Ñ',
    label: 'Español · U+00D1',
    handPath:
      'M 38 156 L 38 56 L 116 156 L 116 56 M 46 32 Q 66 20 82 32 T 112 30',
    vectorPath:
      'M 32 54 L 48 54 L 108 132 L 108 54 L 124 54 L 124 160 L 108 160 L 48 82 L 48 160 L 32 160 Z M 46 30 Q 64 16 80 28 T 114 26 L 114 38 Q 92 48 76 36 T 46 42 Z',
    nodes: [
      { x: 32, y: 54 },
      { x: 108, y: 132 },
      { x: 124, y: 160 },
      { x: 48, y: 82 },
      { x: 46, y: 30 },
      { x: 114, y: 26 },
    ],
  },
  {
    char: 'g',
    label: 'Descendente · U+0067',
    handPath:
      'M 106 72 C 74 58 46 82 50 112 C 54 138 86 142 106 116 L 106 162 C 106 184 72 192 52 176',
    vectorPath:
      'M 114 66 L 114 156 C 114 188 76 196 46 180 L 54 166 C 76 178 98 172 98 152 L 98 134 C 82 146 42 142 40 106 C 38 72 74 52 114 66 Z M 98 82 C 76 72 56 86 56 106 C 56 126 78 132 98 118 Z',
    nodes: [
      { x: 114, y: 66 },
      { x: 114, y: 156 },
      { x: 46, y: 180 },
      { x: 40, y: 106 },
      { x: 98, y: 82 },
      { x: 56, y: 106 },
    ],
  },
];

export function HeroSection({ onGoToStudio, onDownloadQuickPdf }: HeroSectionProps) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const current = SPECIMEN_SAMPLES[selectedIndex];

  return (
    <section className="border-b border-neutral-200 bg-white">
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-12 px-6 py-16 lg:grid-cols-12 lg:items-stretch lg:py-20">
        <div className="flex flex-col justify-center lg:col-span-7">
          <p className="text-sm font-medium text-[#1D4ED8] mb-3">
            Creador tipográfico en el navegador
          </p>
          <h1
            className="font-display font-semibold tracking-tight text-neutral-950 leading-[1.08]"
            style={{
              fontSize: 'clamp(2.25rem, 4vw, 3.5rem)',
              textWrap: 'balance',
            }}
          >
            Convierte tu letra a mano en una fuente OTF real
          </h1>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-neutral-600 sm:text-lg">
            Descarga nuestra plantilla oficial de glifos, escribe el alfabeto en papel con tinta
            oscura, sube la foto o el escaneo y obtén tu tipografía OpenType (
            <span className="font-mono-tabular text-sm font-medium text-neutral-800">.otf</span>)
            lista para instalar en Windows, macOS, Canva o Figma.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => onGoToStudio('template')}
              className="inline-flex items-center gap-2 rounded-lg bg-[#1D4ED8] px-5 py-3 text-sm font-semibold text-white hover:bg-[#1E40AF] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] focus-visible:ring-offset-2 cursor-pointer"
            >
              <span>Comenzar ahora</span>
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onDownloadQuickPdf}
              className="inline-flex items-center gap-2 rounded-lg border border-neutral-300 bg-white px-5 py-3 text-sm font-semibold text-neutral-800 hover:bg-neutral-50 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] cursor-pointer"
            >
              <Download className="h-4 w-4 text-neutral-600" />
              <span>Descargar plantilla PDF</span>
            </button>
          </div>

          <div className="mt-7 flex flex-wrap items-center gap-2.5 text-xs text-neutral-500">
            <span>Procesamiento 100% local</span>
            <span aria-hidden="true">·</span>
            <span>Sin registro ni subida a servidores</span>
            <span aria-hidden="true">·</span>
            <span>Soporte completo para Ñ y tildes</span>
          </div>
        </div>

        <div className="lg:col-span-5 flex">
          <div className="w-full rounded-xl border border-neutral-200 bg-[#FAFAFA] p-6 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-4 border-b border-neutral-200 pb-4">
              <div>
                <p className="text-xs font-medium text-neutral-500">
                  Vectorización de glifos en tiempo real
                </p>
                <p className="font-mono-tabular text-xs text-neutral-700 mt-0.5">
                  {current.label}
                </p>
              </div>
              <div className="flex items-center gap-1 rounded-lg bg-neutral-200/70 p-1">
                {SPECIMEN_SAMPLES.map((item, idx) => (
                  <button
                    key={item.char}
                    type="button"
                    onClick={() => setSelectedIndex(idx)}
                    className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      selectedIndex === idx
                        ? 'bg-white text-neutral-950 shadow-sm'
                        : 'text-neutral-600 hover:text-neutral-950'
                    }`}
                  >
                    {item.char}
                  </button>
                ))}
              </div>
            </div>

            <div className="my-5 grid grid-cols-2 gap-4">
              <div className="rounded-lg border border-neutral-200 bg-white p-3">
                <p className="text-[11px] font-medium text-neutral-500 mb-2">
                  1. Trazo escaneado
                </p>
                <svg viewBox="0 0 160 200" className="w-full h-40">
                  <line x1="8" y1="36" x2="152" y2="36" stroke="#BFDBFE" strokeDasharray="4 4" strokeWidth="1" />
                  <line x1="8" y1="74" x2="152" y2="74" stroke="#BFDBFE" strokeDasharray="4 4" strokeWidth="1" />
                  <line x1="8" y1="156" x2="152" y2="156" stroke="#60A5FA" strokeWidth="1.5" />
                  <line x1="8" y1="186" x2="152" y2="186" stroke="#BFDBFE" strokeDasharray="4 4" strokeWidth="1" />
                  <path
                    d={current.handPath}
                    fill="none"
                    stroke="#111827"
                    strokeWidth="12"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>

              <div className="rounded-lg border border-neutral-200 bg-white p-3">
                <p className="text-[11px] font-medium text-[#1D4ED8] mb-2">
                  2. Curvas Bézier (.OTF)
                </p>
                <svg viewBox="0 0 160 200" className="w-full h-40">
                  <line x1="8" y1="36" x2="152" y2="36" stroke="#E5E7EB" strokeDasharray="4 4" strokeWidth="1" />
                  <line x1="8" y1="156" x2="152" y2="156" stroke="#D1D5DB" strokeWidth="1" />
                  <path
                    d={current.vectorPath}
                    fill="#1D4ED8"
                    fillOpacity="0.14"
                    stroke="#1D4ED8"
                    strokeWidth="1.75"
                    fillRule="evenodd"
                  />
                  {current.nodes.map((node, i) => (
                    <rect
                      key={i}
                      x={node.x - 3}
                      y={node.y - 3}
                      width="6"
                      height="6"
                      fill="#FFFFFF"
                      stroke="#1D4ED8"
                      strokeWidth="1.5"
                    />
                  ))}
                </svg>
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-neutral-200 pt-4 text-xs text-neutral-600">
              <span>Escala: 1000 UPM · Asc. 800 · Desc. -200</span>
              <button
                type="button"
                onClick={() => onGoToStudio('scan')}
                className="font-semibold text-[#1D4ED8] hover:underline underline-offset-4 whitespace-nowrap cursor-pointer"
              >
                Probar con mi hoja →
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
