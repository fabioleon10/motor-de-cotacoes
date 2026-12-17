"use client";

import { useState } from "react";
import { classeBotao } from "@/components/ui";
import { linkWhatsApp } from "@/lib/comercial";
import { registrarEnvio } from "@/app/(app)/negociacoes/actions";

/** Copiar link e enviar pelo WhatsApp (marca a negociação como "Em negociação"). */
export function AcoesProposta({
  token,
  numero,
  negociacaoId,
  clienteNome,
  clienteCelular,
  compacto = false,
}: {
  token: string;
  numero: number;
  negociacaoId: string;
  clienteNome: string;
  clienteCelular: string;
  compacto?: boolean;
}) {
  const [copiado, setCopiado] = useState(false);
  const url = () => `${window.location.origin}/p/${token}`;

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(url());
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      window.prompt("Copie o link da proposta:", url());
    }
  };

  const enviar = () => {
    const primeiroNome = clienteNome.split(" ")[0];
    const texto = `Olá, ${primeiroNome}! Aqui é da Guarita Proteção Veicular. Segue a sua proposta nº ${String(numero).padStart(6, "0")}: ${url()}`;
    window.open(linkWhatsApp(clienteCelular, texto), "_blank", "noopener");
    registrarEnvio(negociacaoId, numero);
  };

  const t = compacto ? "sm" : "md";
  return (
    <div className="flex flex-wrap gap-2">
      <a href={`/p/${token}`} target="_blank" className={classeBotao("secundario", t)}>
        Ver proposta ↗
      </a>
      <button onClick={copiar} className={classeBotao("secundario", t)}>
        {copiado ? "Link copiado ✓" : "Copiar link"}
      </button>
      <button onClick={enviar} className={classeBotao("primario", t)}>
        Enviar no WhatsApp
      </button>
    </div>
  );
}
