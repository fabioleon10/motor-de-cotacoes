"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { sair } from "@/app/login/actions";
import { Logo } from "./Logo";

const GRUPOS = [
  { titulo: null, itens: [{ href: "/", nome: "Início" }] },
  {
    titulo: "Negociações",
    itens: [
      { href: "/negociacoes/nova", nome: "Nova negociação" },
      { href: "/negociacoes", nome: "Funil" },
    ],
  },
  { titulo: "Cotações", itens: [{ href: "/cotacoes", nome: "Histórico e propostas" }] },
];

const CONFIG = {
  titulo: "Configuração",
  itens: [
    { href: "/config/regionais", nome: "Regionais" },
    { href: "/config/bases", nome: "Bases" },
    { href: "/config/servicos", nome: "Serviços" },
    { href: "/config/adicionais", nome: "Adicionais" },
    { href: "/config/planos", nome: "Planos" },
    { href: "/config/tabelas", nome: "Tabelas de preços" },
    { href: "/config/usuarios", nome: "Usuários" },
  ],
};

export function Menu({ nome, papel }: { nome: string; papel: "admin" | "vendedor" }) {
  const caminho = usePathname();
  const [aberto, setAberto] = useState(false);
  const grupos = papel === "admin" ? [...GRUPOS, CONFIG] : GRUPOS;

  const ativo = (href: string) =>
    href === "/"
      ? caminho === "/"
      : href === "/negociacoes"
        ? caminho === "/negociacoes" || (caminho.startsWith("/negociacoes/") && !caminho.startsWith("/negociacoes/nova"))
        : caminho.startsWith(href);

  return (
    <>
      {/* topo no celular */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-marca-900 bg-marca-800 px-4 py-3 lg:hidden">
        <Link href="/" onClick={() => setAberto(false)}>
          <Logo claro sub={false} />
        </Link>
        <button
          onClick={() => setAberto((v) => !v)}
          className="rounded-lg px-3 py-2 text-sm font-semibold text-white ring-1 ring-marca-600"
          aria-expanded={aberto}
        >
          {aberto ? "Fechar" : "Menu"}
        </button>
      </header>

      <aside
        className={`${aberto ? "block" : "hidden"} fixed inset-x-0 top-[57px] bottom-0 z-20 overflow-y-auto bg-marca-900 lg:sticky lg:top-0 lg:block lg:h-dvh lg:w-64 lg:shrink-0`}
      >
        <div className="hidden px-5 pt-6 pb-4 lg:block">
          <Link href="/">
            <Logo claro />
          </Link>
        </div>
        <nav className="px-3 pb-4">
          {grupos.map((g, i) => (
            <div key={i} className="mt-3">
              {g.titulo && (
                <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-marca-300">{g.titulo}</p>
              )}
              {g.itens.map((it) => (
                <Link
                  key={it.href}
                  href={it.href}
                  onClick={() => setAberto(false)}
                  className={`block rounded-lg px-3 py-2 text-sm font-medium transition ${
                    ativo(it.href) ? "bg-marca-700 text-white ring-1 ring-marca-500" : "text-marca-100 hover:bg-marca-800"
                  }`}
                >
                  {it.nome}
                </Link>
              ))}
            </div>
          ))}
        </nav>
        <div className="border-t border-marca-800 px-5 py-4">
          <p className="truncate text-sm font-semibold text-white">{nome}</p>
          <p className="text-xs text-marca-300">{papel === "admin" ? "Administrador" : "Vendedor"}</p>
          <form action={sair} className="mt-3">
            <button className="text-xs font-semibold text-ambar-400 hover:text-ambar-300">Sair</button>
          </form>
        </div>
      </aside>
    </>
  );
}
