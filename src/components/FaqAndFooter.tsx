import { useState } from 'react';
import { ChevronDown } from 'lucide-react';

const FAQS = [
  {
    q: '¿Se suben mis fotos o mi escritura a algún servidor?',
    a: 'No. Tanto la detección de las esquinas de la plantilla como el recorte de casillas, la vectorización en curvas Bézier y la compilación del archivo .OTF se ejecutan íntegramente en tu navegador.',
  },
  {
    q: '¿Qué rotulador o bolígrafo funciona mejor en la plantilla impresa?',
    a: 'Recomendamos un rotulador negro de punta fina o media (0.7 a 1.2 mm) o un bolígrafo de tinta gel oscura sobre papel blanco liso. Evita lápices muy claros para que el contraste al escanear sea nítido.',
  },
  {
    q: '¿Cómo instalo el archivo .OTF generado en mi ordenador?',
    a: 'En Windows haz doble clic en el archivo .otf y pulsa "Instalar". En macOS ábrelo con Catálogo Tipográfico y pulsa "Instalar tipo de letra". Después aparecerá disponible en Word, Photoshop, Illustrator, Figma o Canva.',
  },
  {
    q: '¿Puedo combinar glifos escaneados con dibujos hechos en pantalla o archivos SVG?',
    a: 'Sí. Tras procesar tus hojas escaneadas puedes hacer clic sobre cualquier carácter de la cuadrícula para retocarlo a mano alzada, ajustar sus márgenes laterales o reemplazarlo importando un archivo .svg individual.',
  },
  {
    q: '¿Qué licencia tienen las fuentes que creo con FontMaker?',
    a: 'Cada fuente que generas es 100% tuya. Puedes usar el archivo .OTF resultante libremente en proyectos personales, editoriales, diseños comerciales o sitios web.',
  },
];

export function FaqAndFooter() {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <>
      <section id="preguntas" className="border-t border-neutral-200 bg-white">
        <div className="mx-auto max-w-4xl px-6 py-16">
          <h2 className="font-display text-2xl font-semibold tracking-tight text-neutral-950 sm:text-3xl">
            Preguntas frecuentes
          </h2>
          <p className="mt-2 text-sm text-neutral-600">
            Todo lo que necesitas saber antes de imprimir tu plantilla y generar tu archivo OpenType.
          </p>

          <div className="mt-8 divide-y divide-neutral-200 border-t border-b border-neutral-200">
            {FAQS.map((item, idx) => {
              const isOpen = openIdx === idx;
              return (
                <div key={idx}>
                  <button
                    type="button"
                    onClick={() => setOpenIdx(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 py-4 text-left text-sm font-semibold text-neutral-950 hover:text-[#1D4ED8] transition-colors cursor-pointer"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-neutral-500 transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <p className="pb-4 text-sm leading-relaxed text-neutral-600">
                      {item.a}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <footer className="border-t border-neutral-200 bg-[#FAFAFA]">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-6 py-8 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3 text-sm">
            <span className="font-display font-semibold text-neutral-950">FontMaker</span>
            <span aria-hidden="true" className="text-neutral-300">·</span>
            <span className="text-neutral-500">Generador de fuentes OTF en el navegador</span>
          </div>

          <div className="flex items-center gap-6 text-xs text-neutral-500">
            <a href="#como-funciona" className="hover:text-neutral-950">
              Cómo funciona
            </a>
            <a href="#estudio" className="hover:text-neutral-950">
              Plantillas y Estudio
            </a>
            <a href="#preguntas" className="hover:text-neutral-950">
              Preguntas
            </a>
          </div>
        </div>
      </footer>
    </>
  );
}
