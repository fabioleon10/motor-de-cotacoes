"use client";

export function BotaoImprimir() {
  return (
    <button
      onClick={() => window.print()}
      className="inline-flex items-center justify-center rounded-xl border border-stone-300 px-5 py-3 text-sm font-semibold text-stone-700 hover:bg-stone-50"
    >
      Salvar em PDF / imprimir
    </button>
  );
}
