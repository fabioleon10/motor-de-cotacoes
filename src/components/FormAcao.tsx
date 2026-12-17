"use client";

import { useActionState, type ReactNode } from "react";
import { Botao } from "@/components/ui";
import type { Estado } from "@/app/(app)/config/actions";

/** Formulário com feedback (erro/sucesso) para as telas de configuração. */
export function FormAcao({
  acao,
  children,
  textoBotao = "Salvar",
  className = "",
}: {
  acao: (estado: Estado, form: FormData) => Promise<Estado>;
  children: ReactNode;
  textoBotao?: string;
  className?: string;
}) {
  const [estado, enviar, pendente] = useActionState(acao, { erro: null, ok: null });
  return (
    <form action={enviar} className={className}>
      {children}
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Botao type="submit" tamanho="sm" disabled={pendente}>
          {pendente ? "Salvando…" : textoBotao}
        </Botao>
        {estado.erro && <span className="text-sm text-red-700">{estado.erro}</span>}
        {!estado.erro && estado.ok && !pendente && <span className="text-sm text-emerald-700">{estado.ok}</span>}
      </div>
    </form>
  );
}
