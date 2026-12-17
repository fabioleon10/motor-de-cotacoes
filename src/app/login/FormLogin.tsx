"use client";

import { useActionState } from "react";
import { Aviso, Botao, Campo, classeInput } from "@/components/ui";
import { entrar } from "./actions";

export function FormLogin({ erroInicial }: { erroInicial: string | null }) {
  const [estado, acao, pendente] = useActionState(entrar, { erro: erroInicial });
  return (
    <form action={acao} className="space-y-4">
      {estado.erro && <Aviso tipo="erro">{estado.erro}</Aviso>}
      <Campo rotulo="E-mail">
        <input name="email" type="email" required autoComplete="email" className={classeInput} />
      </Campo>
      <Campo rotulo="Senha">
        <input name="senha" type="password" required autoComplete="current-password" className={classeInput} />
      </Campo>
      <Botao type="submit" className="w-full" disabled={pendente}>
        {pendente ? "Entrando…" : "Entrar"}
      </Botao>
    </form>
  );
}
