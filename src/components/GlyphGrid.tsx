import { useState } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { ALL_GLYPHS } from '../data/glyphSets';
import { GlyphCategory, GlyphData, GlyphDefinition } from '../types/font';

interface GlyphGridProps {
  glyphMap: Record<string, GlyphData>;
  onSelectGlyph: (def: GlyphDefinition) => void;
  onClearGlyph: (char: string) => void;
  onClearAll: () => void;
}

type FilterOption = 'all' | GlyphCategory;

const FILTER_TABS: { id: FilterOption; label: string }[] = [
  { id: 'all', label: 'Todos' },
  { id: 'uppercase', label: 'Mayúsculas' },
  { id: 'lowercase', label: 'Minúsculas' },
  { id: 'numbers', label: 'Números' },
  { id: 'spanish', label: 'Español y signos' },
];

const SOURCE_LABELS: Record<GlyphData['source'], string> = {
  scan: 'Escaneado',
  draw: 'Dibujado',
  svg: 'SVG',
  sample: 'Ejemplo',
};

export function GlyphGrid({
  glyphMap,
  onSelectGlyph,
  onClearGlyph,
  onClearAll,
}: GlyphGridProps) {
  const [filter, setFilter] = useState<FilterOption>('all');

  const filteredGlyphs =
    filter === 'all'
      ? ALL_GLYPHS
      : ALL_GLYPHS.filter((g) => g.category === filter);

  const completedCount = Object.keys(glyphMap).length;

  return (
    <div className="border-t border-neutral-200 pt-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-lg font-semibold text-neutral-950">
            Cuadrícula de glifos ({completedCount}/{ALL_GLYPHS.length} listos)
          </h3>
          <p className="text-xs text-neutral-600 mt-0.5">
            Haz clic en cualquier casilla para dibujarla a mano, retocarla o importar un archivo SVG.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-neutral-100 p-1">
            {FILTER_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  filter === tab.id
                    ? 'bg-white text-neutral-950 shadow-sm'
                    : 'text-neutral-600 hover:text-neutral-950'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {completedCount > 0 && (
            <button
              type="button"
              onClick={onClearAll}
              className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-xs font-medium text-neutral-600 hover:text-red-600 hover:border-red-200 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Vaciar todo</span>
            </button>
          )}
        </div>
      </div>

      <div className="mt-5 grid grid-cols-3 gap-3 sm:grid-cols-5 md:grid-cols-7 lg:grid-cols-9">
        {filteredGlyphs.map((def) => {
          const data = glyphMap[def.char];
          return (
            <div
              key={def.codePoint}
              className={`group relative flex flex-col rounded-xl border transition-colors ${
                data
                  ? 'border-neutral-300 bg-white hover:border-[#1D4ED8]'
                  : 'border-neutral-200 bg-[#FAFAFA] hover:border-neutral-300 hover:bg-white'
              }`}
            >
              <div className="flex items-center justify-between border-b border-neutral-100 px-2.5 py-1.5">
                <span className="text-xs font-bold text-neutral-900">
                  {def.char}
                </span>
                <span className="text-[10px] text-neutral-400">
                  {data ? SOURCE_LABELS[data.source] : 'Vacío'}
                </span>
              </div>

              <button
                type="button"
                onClick={() => onSelectGlyph(def)}
                className="relative flex h-24 w-full items-center justify-center p-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] rounded-b-xl"
              >
                {/* Baseline guide */}
                <div
                  className="pointer-events-none absolute inset-x-2 border-t border-sky-200"
                  style={{ top: '78%' }}
                />

                {data ? (
                  <svg
                    viewBox={`0 0 ${Math.max(700, data.advanceWidth + 100)} 1000`}
                    className="h-full w-full"
                    preserveAspectRatio="xMidYMid meet"
                  >
                    <path
                      d={data.svgPath}
                      fill="#111827"
                      fillRule="evenodd"
                    />
                  </svg>
                ) : (
                  <span className="font-display text-2xl text-neutral-200 select-none">
                    {def.char}
                  </span>
                )}

                <span className="pointer-events-none absolute bottom-1.5 right-1.5 rounded bg-white/90 p-1 text-neutral-500 opacity-0 group-hover:opacity-100 transition-opacity shadow-xs">
                  <Pencil className="h-3 w-3" />
                </span>
              </button>

              {data && (
                <button
                  type="button"
                  title={`Eliminar glifo ${def.char}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onClearGlyph(def.char);
                  }}
                  className="absolute top-1 right-1 hidden group-hover:flex h-5 w-5 items-center justify-center rounded bg-white text-neutral-400 hover:text-red-600 shadow-xs cursor-pointer"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
