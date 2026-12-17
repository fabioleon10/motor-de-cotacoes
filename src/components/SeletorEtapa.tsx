"use client";

import { useState, useTransition } from "react";
import { Botao, classeInput } from "@/components/ui";
import { ETAPAS, MOTIVOS_PERDA } from "@/lib/comercial";
import { moverEtapa } from "@/app/(app)/negociacoes/actions";

const COR_ATIVA: Record<string, string> = {
  novo_lead: "bg-stone-700 text-white",
  cotacao: "bg-sky-700 text-white",
  em_negociacao: "bg-ambar-500 text-tinta",
  venda: "bg-emerald-600 text-white",
  perdida: "bg-red-600 text-white",
};

export function SeletorEtapa({ id, etapa }: { id: string; etapa: string }) {
  const [pendente, iniciar] = useTransition();
  const [pedindoMotivo, setPedindoMotivo] = useState(false);
  const [motivo, setMotivo] = useState(MOTIVOS_PERDA[0]);
  const [erro, setErro] = useState<string | null>(null);

  const mover = (nova: string, m?: string) =>
    iniciar(async () => {
      const r = await moverEtapa(id, nova, m);
      setErro(r.erro);
      if (!r.erro) setPedindoMotivo(false);
    });

  return (
    <div>
      <div className="flex flex-wrap gap-1.5">
        {ETAPAS.map((e) => (
          <button
            key={e.id}
            disabled={pendente || e.id === etapa}
            onClick={() => (e.id === "perdida" ? setPedindoMotivo(true) : mover(e.id))}
            className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
              e.id === etapa ? COR_ATIVA[e.id] : "bg-white text-stone-700 ring-1 ring-stone-200 hover:bg-stone-50"
            } disabled:cursor-default`}
          >
            {e.nome}
          </button>
        ))}
      </div>
      {pedindoMotivo && (
        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-red-50 p-3">
          <span className="text-sm font-semibold text-red-900">Motivo da perda:</span>
          <select value={motivo} onChange={(e) => setMotivo(e.target.value)} className={`${classeInput} w-auto`}>
            {MOTIVOS_PERDA.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
          <Botao variante="perigo" tamanho="sm" disabled={pendente} onClick={() => mover("perdida", motivo)}>
            Marcar como perdida
          </Botao>
          <Botao variante="fantasma" tamanho="sm" onClick={() => setPedindoMotivo(false)}>
            Cancelar
          </Botao>
        </div>
      )}
      {erro && <p className="mt-2 text-xs text-red-700">{erro}</p>}
    </div>
  );
}
