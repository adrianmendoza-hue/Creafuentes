export function HowItWorks() {
  const steps = [
    {
      num: '01.',
      title: 'Descarga la plantilla',
      body: 'Elige la plantilla completa de 2 hojas (84 glifos incluyendo Ñ y vocales acentuadas) o la hoja rápida de 1 página. Puedes imprimir el PDF o abrir el PNG en tu tablet.',
    },
    {
      num: '02.',
      title: 'Escribe y sube el escaneo',
      body: 'Rellena cada casilla con rotulador o bolígrafo oscuro respetando la línea base azul. Toma una foto con buena luz o escanea la hoja y súbela aquí.',
    },
    {
      num: '03.',
      title: 'Vectoriza y descarga tu .OTF',
      body: 'Detectamos automáticamente las 4 esquinas, limpiamos el fondo, vectorizamos cada letra en curvas suaves y compilamos tu archivo .otf listo para instalar.',
    },
  ];

  return (
    <section id="como-funciona" className="border-b border-neutral-200 bg-[#FAFAFA]">
      <div className="mx-auto max-w-6xl px-6 py-16">
        <div className="max-w-2xl">
          <h2 className="font-display text-2xl font-semibold tracking-tight text-neutral-950 sm:text-3xl">
            De tu cuaderno a tipografía instalable en tres pasos
          </h2>
          <p className="mt-2 text-base text-neutral-600">
            Todo el procesado ocurre directamente en tu navegador para proteger tus trazos originales.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-8 md:grid-cols-3">
          {steps.map((step) => (
            <div
              key={step.num}
              className="border-t border-neutral-300 pt-5"
            >
              <p className="font-mono-tabular text-sm font-medium text-[#1D4ED8]">
                {step.num}
              </p>
              <h3 className="mt-2 text-lg font-semibold text-neutral-950">
                {step.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-neutral-600">
                {step.body}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
