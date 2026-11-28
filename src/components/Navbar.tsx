interface NavbarProps {
  onStartClick: () => void;
}

export function Navbar({ onStartClick }: NavbarProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-neutral-200 bg-[#FAFAFA]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-6 py-4">
        <a
          href="#"
          className="font-display text-xl font-semibold tracking-tight text-neutral-950 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] rounded"
        >
          FontMaker
        </a>

        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-neutral-600">
          <a
            href="#como-funciona"
            className="hover:text-neutral-950 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Cómo funciona
          </a>
          <a
            href="#estudio"
            className="hover:text-neutral-950 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Plantillas
          </a>
          <a
            href="#estudio"
            onClick={onStartClick}
            className="hover:text-neutral-950 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Estudio OTF
          </a>
          <a
            href="#preguntas"
            className="hover:text-neutral-950 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Preguntas
          </a>
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onStartClick}
            className="rounded-lg bg-[#1D4ED8] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1E40AF] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] focus-visible:ring-offset-2 cursor-pointer"
          >
            Crear mi fuente
          </button>
        </div>
      </div>
    </header>
  );
}
