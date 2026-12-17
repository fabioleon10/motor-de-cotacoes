import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

type Variante = "primario" | "secundario" | "fantasma" | "perigo" | "ambar";

const VARIANTES: Record<Variante, string> = {
  primario: "bg-marca-700 text-white hover:bg-marca-800 shadow-sm",
  secundario: "bg-white text-marca-800 border border-marca-200 hover:bg-marca-50",
  fantasma: "text-marca-700 hover:bg-marca-50",
  perigo: "bg-white text-red-700 border border-red-200 hover:bg-red-50",
  ambar: "bg-ambar-400 text-tinta hover:bg-ambar-500 shadow-sm",
};

export function classeBotao(variante: Variante = "primario", tamanho: "sm" | "md" = "md") {
  return [
    "inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition disabled:opacity-50 disabled:pointer-events-none",
    tamanho === "sm" ? "px-3 py-1.5 text-sm" : "px-4 py-2.5 text-sm",
    VARIANTES[variante],
  ].join(" ");
}

export function Botao({
  variante = "primario",
  tamanho = "md",
  className = "",
  ...props
}: ComponentProps<"button"> & { variante?: Variante; tamanho?: "sm" | "md" }) {
  return <button {...props} className={`${classeBotao(variante, tamanho)} ${className}`} />;
}

export function BotaoLink({
  variante = "primario",
  tamanho = "md",
  className = "",
  ...props
}: ComponentProps<typeof Link> & { variante?: Variante; tamanho?: "sm" | "md" }) {
  return <Link {...props} className={`${classeBotao(variante, tamanho)} ${className}`} />;
}

export const classeInput =
  "w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-sm text-tinta placeholder:text-stone-400 focus:border-marca-500 focus:outline-none focus:ring-2 focus:ring-marca-200 disabled:bg-stone-100";

export function Campo({
  rotulo,
  dica,
  erro,
  children,
  className = "",
}: {
  rotulo: string;
  dica?: ReactNode;
  erro?: string | null;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-stone-600">{rotulo}</span>
      {children}
      {erro ? (
        <span className="mt-1 block text-xs text-red-700">{erro}</span>
      ) : dica ? (
        <span className="mt-1 block text-xs text-stone-500">{dica}</span>
      ) : null}
    </label>
  );
}

export function Cartao({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-2xl border border-stone-200 bg-white p-4 sm:p-5 ${className}`}>{children}</section>;
}

export function TituloPagina({
  titulo,
  sub,
  acoes,
}: {
  titulo: string;
  sub?: ReactNode;
  acoes?: ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-tinta sm:text-3xl">{titulo}</h1>
        {sub && <p className="mt-1 text-sm text-stone-600">{sub}</p>}
      </div>
      {acoes && <div className="flex flex-wrap gap-2">{acoes}</div>}
    </div>
  );
}

const CORES_SELO = {
  cinza: "bg-stone-100 text-stone-700",
  marca: "bg-marca-100 text-marca-800",
  ambar: "bg-ambar-100 text-ambar-700",
  verde: "bg-emerald-100 text-emerald-800",
  vermelho: "bg-red-100 text-red-800",
  azul: "bg-sky-100 text-sky-800",
};

export function Selo({ cor = "cinza", children }: { cor?: keyof typeof CORES_SELO; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${CORES_SELO[cor]}`}>
      {children}
    </span>
  );
}

export function Aviso({ tipo = "info", children }: { tipo?: "info" | "erro" | "ok" | "alerta"; children: ReactNode }) {
  const c = {
    info: "border-sky-200 bg-sky-50 text-sky-900",
    erro: "border-red-200 bg-red-50 text-red-900",
    ok: "border-emerald-200 bg-emerald-50 text-emerald-900",
    alerta: "border-ambar-300 bg-ambar-100 text-ambar-700",
  }[tipo];
  return <div className={`rounded-xl border px-4 py-3 text-sm ${c}`}>{children}</div>;
}

export function Vazio({ children }: { children: ReactNode }) {
  return <div className="rounded-2xl border border-dashed border-stone-300 p-8 text-center text-sm text-stone-500">{children}</div>;
}
