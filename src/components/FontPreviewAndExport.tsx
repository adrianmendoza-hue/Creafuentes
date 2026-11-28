import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Download, Type } from 'lucide-react';
import { ALL_GLYPHS } from '../data/glyphSets';
import { FontMetadata, GlyphData } from '../types/font';
import {
  buildOpenTypeFont,
  downloadOtfFile,
  fontToArrayBuffer,
  generateFontFaceCss,
} from '../utils/otfBuilder';

interface FontPreviewAndExportProps {
  glyphMap: Record<string, GlyphData>;
  metadata: FontMetadata;
  onMetadataChange: (next: FontMetadata) => void;
  onGoToScan: () => void;
}

const SAMPLE_PHRASES = [
  'El veloz murciélago hindú comía feliz cardillo y kiwi. ¿Qué tal 2026?',
  'Diseño tipográfico español con Ñ, ñ, á, é, í, ó, ú y signos ¡Hola!',
  'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ · abcdefghijklmnñopqrstuvwxyz · 0123456789',
];

export function FontPreviewAndExport({
  glyphMap,
  metadata,
  onMetadataChange,
  onGoToScan,
}: FontPreviewAndExportProps) {
  const [previewText, setPreviewText] = useState(SAMPLE_PHRASES[0]);
  const [fontSize, setFontSize] = useState(44);
  const [lineHeight, setLineHeight] = useState(1.35);
  const [liveFamilyToken, setLiveFamilyToken] = useState<string | null>(null);
  const [compileError, setCompileError] = useState<string | null>(null);
  const [copiedCss, setCopiedCss] = useState(false);

  const glyphCount = Object.keys(glyphMap).length;

  const compiledFont = useMemo(() => {
    if (glyphCount === 0) return null;
    try {
      return buildOpenTypeFont(glyphMap, metadata);
    } catch (err) {
      console.error(err);
      return null;
    }
  }, [glyphMap, metadata, glyphCount]);

  useEffect(() => {
    if (!compiledFont) {
      setLiveFamilyToken(null);
      return;
    }

    let cancelled = false;
    const uniqueFamily = `FontMakerLive_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

    try {
      const buffer = fontToArrayBuffer(compiledFont);
      const face = new FontFace(uniqueFamily, buffer);
      face
        .load()
        .then((loaded) => {
          if (cancelled) return;
          document.fonts.add(loaded);
          setLiveFamilyToken(uniqueFamily);
          setCompileError(null);
        })
        .catch(() => {
          if (!cancelled) {
            setCompileError('Algunos trazos no pudieron previsualizarse, pero puedes descargar el archivo .OTF.');
          }
        });
    } catch {
      setCompileError('Error al compilar la tabla OpenType.');
    }

    return () => {
      cancelled = true;
    };
  }, [compiledFont]);

  const handleDownloadOtf = () => {
    if (!compiledFont) return;
    downloadOtfFile(compiledFont, metadata.familyName || 'mi-fuente');
  };

  const handleCopyCss = async () => {
    const css = generateFontFaceCss(metadata.familyName, metadata.familyName);
    await navigator.clipboard.writeText(css);
    setCopiedCss(true);
    setTimeout(() => setCopiedCss(false), 2000);
  };

  const coverage = useMemo(() => {
    const counts = { uppercase: 0, lowercase: 0, numbers: 0, spanish: 0 };
    const totals = { uppercase: 0, lowercase: 0, numbers: 0, spanish: 0 };
    for (const def of ALL_GLYPHS) {
      totals[def.category]++;
      if (glyphMap[def.char]) counts[def.category]++;
    }
    return { counts, totals };
  }, [glyphMap]);

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
      {/* Left: Font Metadata & Export */}
      <div className="lg:col-span-5 space-y-5">
        <div className="rounded-xl border border-neutral-200 bg-white p-5 space-y-4">
          <h3 className="text-base font-semibold text-neutral-950">
            Ajustes de la tipografía (.OTF)
          </h3>

          <div>
            <label htmlFor="font-family" className="block text-xs font-medium text-neutral-700 mb-1">
              Nombre de la fuente
            </label>
            <input
              id="font-family"
              type="text"
              value={metadata.familyName}
              onChange={(e) =>
                onMetadataChange({ ...metadata, familyName: e.target.value })
              }
              placeholder="Ej. MiLetraMano"
              className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 focus:border-[#1D4ED8] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="font-style" className="block text-xs font-medium text-neutral-700 mb-1">
                Estilo
              </label>
              <select
                id="font-style"
                value={metadata.styleName}
                onChange={(e) =>
                  onMetadataChange({ ...metadata, styleName: e.target.value })
                }
                className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 focus:border-[#1D4ED8] focus:outline-none"
              >
                <option value="Regular">Regular</option>
                <option value="Bold">Bold</option>
                <option value="Italic">Italic</option>
              </select>
            </div>

            <div>
              <label htmlFor="font-designer" className="block text-xs font-medium text-neutral-700 mb-1">
                Autor / Diseñador
              </label>
              <input
                id="font-designer"
                type="text"
                value={metadata.designer}
                onChange={(e) =>
                  onMetadataChange({ ...metadata, designer: e.target.value })
                }
                placeholder="Tu nombre"
                className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <label htmlFor="letter-spacing" className="font-medium text-neutral-700">
                Espaciado entre letras (tracking)
              </label>
              <span className="font-mono-tabular text-neutral-600">{metadata.letterSpacing}</span>
            </div>
            <input
              id="letter-spacing"
              type="range"
              min={-40}
              max={120}
              value={metadata.letterSpacing}
              onChange={(e) =>
                onMetadataChange({ ...metadata, letterSpacing: Number(e.target.value) })
              }
              className="w-full accent-[#1D4ED8]"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <label htmlFor="space-width" className="font-medium text-neutral-700">
                Ancho del espacio entre palabras
              </label>
              <span className="font-mono-tabular text-neutral-600">{metadata.spaceWidth}</span>
            </div>
            <input
              id="space-width"
              type="range"
              min={180}
              max={520}
              value={metadata.spaceWidth}
              onChange={(e) =>
                onMetadataChange({ ...metadata, spaceWidth: Number(e.target.value) })
              }
              className="w-full accent-[#1D4ED8]"
            />
          </div>
        </div>

        {/* Coverage Breakdown */}
        <div className="rounded-xl border border-neutral-200 bg-[#FAFAFA] p-4">
          <p className="text-xs font-semibold text-neutral-900 mb-3">
            Glifos incluidos en el archivo .OTF
          </p>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="flex justify-between border-b border-neutral-200 pb-1.5">
              <span className="text-neutral-600">Mayúsculas</span>
              <span className="font-mono-tabular font-semibold text-neutral-900">
                {coverage.counts.uppercase}/{coverage.totals.uppercase}
              </span>
            </div>
            <div className="flex justify-between border-b border-neutral-200 pb-1.5">
              <span className="text-neutral-600">Minúsculas</span>
              <span className="font-mono-tabular font-semibold text-neutral-900">
                {coverage.counts.lowercase}/{coverage.totals.lowercase}
              </span>
            </div>
            <div className="flex justify-between border-b border-neutral-200 pb-1.5">
              <span className="text-neutral-600">Números</span>
              <span className="font-mono-tabular font-semibold text-neutral-900">
                {coverage.counts.numbers}/{coverage.totals.numbers}
              </span>
            </div>
            <div className="flex justify-between border-b border-neutral-200 pb-1.5">
              <span className="text-neutral-600">Español y signos</span>
              <span className="font-mono-tabular font-semibold text-neutral-900">
                {coverage.counts.spanish}/{coverage.totals.spanish}
              </span>
            </div>
          </div>
        </div>

        {/* Export Actions */}
        <div className="space-y-2.5">
          <button
            type="button"
            disabled={!compiledFont}
            onClick={handleDownloadOtf}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#1D4ED8] px-4 py-3 text-sm font-semibold text-white hover:bg-[#1E40AF] transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Download className="h-4 w-4" />
            <span>Descargar fuente .OTF ({glyphCount} glifos)</span>
          </button>

          <button
            type="button"
            disabled={!compiledFont}
            onClick={handleCopyCss}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-neutral-300 bg-white px-4 py-2.5 text-xs font-semibold text-neutral-800 hover:bg-neutral-50 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {copiedCss ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                <span>CSS @font-face copiado</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 text-neutral-500" />
                <span>Copiar CSS @font-face para web</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Right: Real-Time FontFace Specimen Tester */}
      <div className="lg:col-span-7 flex flex-col rounded-xl border border-neutral-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-200 pb-4">
          <div className="flex items-center gap-2">
            <Type className="h-4 w-4 text-[#1D4ED8]" />
            <h3 className="text-base font-semibold text-neutral-950">
              Probador en vivo de tu fuente .OTF
            </h3>
          </div>

          <div className="flex items-center gap-4 text-xs">
            <label className="flex items-center gap-2 text-neutral-600">
              <span>Tamaño</span>
              <input
                type="range"
                min={20}
                max={96}
                value={fontSize}
                onChange={(e) => setFontSize(Number(e.target.value))}
                className="w-24 accent-[#1D4ED8]"
              />
              <span className="font-mono-tabular w-9 text-right text-neutral-900">
                {fontSize}px
              </span>
            </label>

            <label className="hidden sm:flex items-center gap-2 text-neutral-600">
              <span>Interlineado</span>
              <input
                type="range"
                min={1}
                max={2}
                step={0.05}
                value={lineHeight}
                onChange={(e) => setLineHeight(Number(e.target.value))}
                className="w-20 accent-[#1D4ED8]"
              />
            </label>
          </div>
        </div>

        {glyphCount > 0 ? (
          <>
            <div className="mt-3 flex flex-wrap gap-2">
              {SAMPLE_PHRASES.map((phrase, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setPreviewText(phrase)}
                  className="rounded-md border border-neutral-200 bg-[#FAFAFA] px-2.5 py-1 text-xs text-neutral-600 hover:border-neutral-300 hover:text-neutral-950 cursor-pointer"
                >
                  Frase {i + 1}
                </button>
              ))}
            </div>

            <textarea
              value={previewText}
              onChange={(e) => setPreviewText(e.target.value)}
              rows={5}
              style={{
                fontFamily: liveFamilyToken ? `"${liveFamilyToken}", serif` : 'inherit',
                fontSize: `${fontSize}px`,
                lineHeight,
              }}
              className="mt-4 w-full flex-1 min-h-[260px] resize-none rounded-lg border border-neutral-200 bg-[#FAFAFA] p-4 text-neutral-950 focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
              placeholder="Escribe aquí para probar tu nueva tipografía..."
            />

            {compileError && (
              <p className="mt-2 text-xs text-amber-700">{compileError}</p>
            )}
          </>
        ) : (
          <div className="flex-1 min-h-[300px] flex flex-col items-center justify-center text-center p-8">
            <p className="text-sm font-semibold text-neutral-900">
              Aún no hay glifos vectorizados para generar el .OTF
            </p>
            <p className="mt-1 max-w-sm text-xs text-neutral-600">
              Sube tus hojas escaneadas, carga la plantilla de ejemplo o dibuja al menos una letra
              en la cuadrícula para probar y descargar tu fuente.
            </p>
            <button
              type="button"
              onClick={onGoToScan}
              className="mt-4 rounded-lg bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF] cursor-pointer"
            >
              Ir a subir escaneo o dibujar
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
