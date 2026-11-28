import { useRef, useState } from 'react';
import { FaqAndFooter } from './components/FaqAndFooter';
import { FontPreviewAndExport } from './components/FontPreviewAndExport';
import { GlyphEditorModal } from './components/GlyphEditorModal';
import { GlyphGrid } from './components/GlyphGrid';
import { HeroSection } from './components/HeroSection';
import { HowItWorks } from './components/HowItWorks';
import { Navbar } from './components/Navbar';
import { ScanProcessor } from './components/ScanProcessor';
import { TemplateStep } from './components/TemplateStep';
import { ALL_GLYPHS } from './data/glyphSets';
import {
  FontMetadata,
  GlyphData,
  GlyphDefinition,
  TemplateMode,
} from './types/font';
import { downloadTemplatePdf } from './utils/templateGenerator';

type StudioStep = 'template' | 'scan' | 'export';

export default function App() {
  const studioRef = useRef<HTMLElement>(null);

  const [activeStep, setActiveStep] = useState<StudioStep>('template');
  const [templateMode, setTemplateMode] = useState<TemplateMode>('full');
  const [glyphMap, setGlyphMap] = useState<Record<string, GlyphData>>({});
  const [editingGlyphDef, setEditingGlyphDef] = useState<GlyphDefinition | null>(null);
  const [metadata, setMetadata] = useState<FontMetadata>({
    familyName: 'MiLetraMano',
    styleName: 'Regular',
    designer: '',
    letterSpacing: 0,
    spaceWidth: 320,
    ascender: 800,
    descender: -200,
  });

  const scrollToStudio = (step: StudioStep) => {
    setActiveStep(step);
    studioRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleGlyphsExtracted = (extracted: GlyphData[]) => {
    setGlyphMap((prev) => {
      const next = { ...prev };
      for (const g of extracted) {
        next[g.char] = g;
      }
      return next;
    });
  };

  const handleSaveSingleGlyph = (glyph: GlyphData) => {
    setGlyphMap((prev) => ({
      ...prev,
      [glyph.char]: glyph,
    }));
  };

  const handleClearGlyph = (char: string) => {
    setGlyphMap((prev) => {
      const next = { ...prev };
      delete next[char];
      return next;
    });
  };

  const completedCount = Object.keys(glyphMap).length;

  const studioTabs: { id: StudioStep; label: string }[] = [
    { id: 'template', label: '1. Descargar Plantilla' },
    { id: 'scan', label: `2. Escaneo y Glifos (${completedCount}/${ALL_GLYPHS.length})` },
    { id: 'export', label: '3. Probar y Descargar .OTF' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAFA] text-[#111827]">
      <Navbar onStartClick={() => scrollToStudio('template')} />

      <main className="flex-1">
        <HeroSection
          onGoToStudio={scrollToStudio}
          onDownloadQuickPdf={() => downloadTemplatePdf(templateMode)}
        />

        <HowItWorks />

        {/* Interactive FontMaker Studio */}
        <section id="estudio" ref={studioRef} className="bg-[#FAFAFA] py-16">
          <div className="mx-auto max-w-6xl px-6">
            <div className="flex flex-col gap-6 border-b border-neutral-200 pb-6 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <h2 className="font-display text-2xl font-semibold tracking-tight text-neutral-950 sm:text-3xl">
                  Estudio tipográfico FontMaker
                </h2>
                <p className="mt-1.5 text-sm text-neutral-600">
                  Descarga tu plantilla A4, procesa tus hojas escaneadas o dibuja glifos y exporta tu archivo .OTF.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1 rounded-xl border border-neutral-200 bg-neutral-100 p-1">
                {studioTabs.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveStep(tab.id)}
                    className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      activeStep === tab.id
                        ? 'bg-white text-[#1D4ED8] shadow-xs'
                        : 'text-neutral-600 hover:text-neutral-950'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-8">
              {activeStep === 'template' && (
                <TemplateStep
                  mode={templateMode}
                  onModeChange={setTemplateMode}
                  onContinueToScan={() => setActiveStep('scan')}
                />
              )}

              {activeStep === 'scan' && (
                <div className="space-y-10">
                  <ScanProcessor
                    mode={templateMode}
                    onGlyphsExtracted={handleGlyphsExtracted}
                    onGoToExport={() => setActiveStep('export')}
                  />

                  <GlyphGrid
                    glyphMap={glyphMap}
                    onSelectGlyph={(def) => setEditingGlyphDef(def)}
                    onClearGlyph={handleClearGlyph}
                    onClearAll={() => setGlyphMap({})}
                  />
                </div>
              )}

              {activeStep === 'export' && (
                <FontPreviewAndExport
                  glyphMap={glyphMap}
                  metadata={metadata}
                  onMetadataChange={setMetadata}
                  onGoToScan={() => setActiveStep('scan')}
                />
              )}
            </div>
          </div>
        </section>

        <FaqAndFooter />
      </main>

      {editingGlyphDef && (
        <GlyphEditorModal
          glyphDef={editingGlyphDef}
          existingGlyph={glyphMap[editingGlyphDef.char]}
          onSave={handleSaveSingleGlyph}
          onClose={() => setEditingGlyphDef(null)}
        />
      )}
    </div>
  );
}
