"use client";

import { useMemo, useState } from "react";
import { FormAcao } from "@/components/FormAcao";
import { Campo, Cartao, classeInput } from "@/components/ui";
import { centavosParaTexto, reaisParaCentavos } from "@/lib/comercial";
import type { Faixa } from "@/lib/motor/tipos";
import { salvarTabela } from "../../actions";

interface TabelaCab {
  id: string;
  nome: string;
  vigente_de: string;
  vigente_ate: string | null;
  adesao_padrao_centavos: number;
}

// Cada célula editável guarda o texto digitado; convertemos pra centavos ao salvar.
type Linha = {
  categoria: string;
  de: string;
  ate: string;
  adesao: string;
  partTipo: "fixa" | "percentual";
  partValor: string; // R$ (fixa) ou % (percentual)
  rastreador: boolean;
  mens: Record<string, string>;
};

const paraLinha = (f: Faixa): Linha => ({
  categoria: f.categoria,
  de: centavosParaTexto(f.fipe_de_centavos),
  ate: centavosParaTexto(f.fipe_ate_centavos),
  adesao: f.adesao_centavos == null ? "" : centavosParaTexto(f.adesao_centavos),
  partTipo: f.participacao.tipo,
  partValor:
    f.participacao.tipo === "fixa"
      ? centavosParaTexto(f.participacao.centavos)
      : (f.participacao.bps / 100).toString().replace(".", ","),
  rastreador: f.cobra_rastreador,
  mens: Object.fromEntries(Object.entries(f.mensalidades).map(([k, v]) => [k, v == null ? "" : centavosParaTexto(v)])),
});

function paraFaixa(l: Linha): Faixa | string {
  const de = reaisParaCentavos(l.de);
  const ate = reaisParaCentavos(l.ate);
  if (de == null || ate == null) return "valor FIPE";
  const adesao = l.adesao.trim() ? reaisParaCentavos(l.adesao) : null;
  if (l.adesao.trim() && adesao == null) return "adesão";
  let participacao: Faixa["participacao"];
  if (l.partTipo === "fixa") {
    const c = reaisParaCentavos(l.partValor);
    if (c == null) return "participação";
    participacao = { tipo: "fixa", centavos: c };
  } else {
    const pct = Number(l.partValor.replace(",", "."));
    if (!Number.isFinite(pct) || pct < 0) return "participação";
    participacao = { tipo: "percentual", bps: Math.round(pct * 100) };
  }
  const mensalidades: Record<string, number | null> = {};
  for (const [k, v] of Object.entries(l.mens)) {
    if (!v.trim()) continue;
    const c = reaisParaCentavos(v);
    if (c == null) return "mensalidade";
    mensalidades[k] = c;
  }
  return {
    categoria: l.categoria,
    fipe_de_centavos: de,
    fipe_ate_centavos: ate,
    adesao_centavos: adesao,
    participacao,
    cobra_rastreador: l.rastreador,
    mensalidades,
  };
}

const celula = "w-full min-w-[84px] rounded-md border border-stone-200 bg-white px-2 py-1 text-right text-sm num";

export function EditorTabela({
  tabela,
  faixas,
  planos,
  categorias,
}: {
  tabela: TabelaCab;
  faixas: Faixa[];
  planos: { id: string; nome: string }[];
  categorias: { id: string; nome: string }[];
}) {
  const [linhas, setLinhas] = useState<Linha[]>(() => faixas.map(paraLinha));
  const cats = useMemo(() => {
    const presentes = [...new Set(linhas.map((l) => l.categoria))];
    return categorias.filter((c) => presentes.includes(c.id)).concat(categorias.filter((c) => !presentes.includes(c.id)));
  }, [linhas, categorias]);
  const [catAtiva, setCatAtiva] = useState(cats[0]?.id ?? "carro");

  const convertidas = linhas.map(paraFaixa);
  const erroConversao = convertidas.findIndex((x) => typeof x === "string");
  const json = erroConversao >= 0 ? "" : JSON.stringify(convertidas);

  const atualizar = (i: number, p: Partial<Linha>) => setLinhas((ls) => ls.map((l, j) => (j === i ? { ...l, ...p } : l)));
  const remover = (i: number) => setLinhas((ls) => ls.filter((_, j) => j !== i));
  const adicionar = () => {
    const da = linhas.filter((l) => l.categoria === catAtiva);
    const ult = da[da.length - 1];
    const de = ult ? centavosParaTexto((reaisParaCentavos(ult.ate) ?? 0) + 1) : "0,00";
    setLinhas((ls) => [
      ...ls,
      {
        categoria: catAtiva,
        de,
        ate: "",
        adesao: "",
        partTipo: ult?.partTipo ?? "fixa",
        partValor: ult?.partValor ?? "",
        rastreador: false,
        mens: Object.fromEntries(Object.keys(ult?.mens ?? {}).map((k) => [k, ""])),
      },
    ]);
  };

  const planosDaCat = (cat: string) => {
    const usados = new Set(linhas.filter((l) => l.categoria === cat).flatMap((l) => Object.keys(l.mens)));
    return planos.filter((p) => usados.has(p.id) || usados.size === 0);
  };

  return (
    <FormAcao acao={salvarTabela} textoBotao="Salvar tabela">
      <input type="hidden" name="id" value={tabela.id} />
      <input type="hidden" name="faixas" value={json} />
      <Cartao>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Campo rotulo="Nome">
            <input name="nome" defaultValue={tabela.nome} className={classeInput} />
          </Campo>
          <Campo rotulo="Vigente de">
            <input type="date" name="vigente_de" defaultValue={tabela.vigente_de} required className={classeInput} />
          </Campo>
          <Campo rotulo="Vigente até" dica="Vazio = sem fim">
            <input type="date" name="vigente_ate" defaultValue={tabela.vigente_ate ?? ""} className={classeInput} />
          </Campo>
          <Campo rotulo="Adesão padrão (R$)" dica="Vale quando a faixa não tem adesão própria">
            <input name="adesao_padrao" defaultValue={centavosParaTexto(tabela.adesao_padrao_centavos)} className={`${classeInput} num`} />
          </Campo>
        </div>
      </Cartao>

      <div className="mt-4 flex flex-wrap gap-1">
        {cats.map((c) => (
          <button
            type="button"
            key={c.id}
            onClick={() => setCatAtiva(c.id)}
            className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${
              catAtiva === c.id ? "bg-marca-700 text-white" : "bg-white text-stone-700 ring-1 ring-stone-200"
            }`}
          >
            {c.nome} ({linhas.filter((l) => l.categoria === c.id).length})
          </button>
        ))}
      </div>

      <div className="mt-3 overflow-x-auto rounded-2xl border border-stone-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-stone-50 text-xs uppercase tracking-wide text-stone-500">
            <tr>
              <th className="px-2 py-2 text-left">FIPE de (R$)</th>
              <th className="px-2 py-2 text-left">até (R$)</th>
              {planosDaCat(catAtiva).map((p) => (
                <th key={p.id} className="px-2 py-2 text-left">
                  {p.nome} (R$/mês)
                </th>
              ))}
              <th className="px-2 py-2 text-left">Participação</th>
              <th className="px-2 py-2 text-left">Adesão própria</th>
              <th className="px-2 py-2">Rastreador</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {linhas.map((l, i) =>
              l.categoria !== catAtiva ? null : (
                <tr key={i} className={`border-t border-stone-100 ${typeof convertidas[i] === "string" ? "bg-red-50" : ""}`}>
                  <td className="px-2 py-1.5">
                    <input value={l.de} onChange={(e) => atualizar(i, { de: e.target.value })} className={celula} />
                  </td>
                  <td className="px-2 py-1.5">
                    <input value={l.ate} onChange={(e) => atualizar(i, { ate: e.target.value })} className={celula} />
                  </td>
                  {planosDaCat(catAtiva).map((p) => (
                    <td key={p.id} className="px-2 py-1.5">
                      <input
                        value={l.mens[p.id] ?? ""}
                        placeholder="—"
                        onChange={(e) => atualizar(i, { mens: { ...l.mens, [p.id]: e.target.value } })}
                        className={celula}
                      />
                    </td>
                  ))}
                  <td className="px-2 py-1.5">
                    <div className="flex gap-1">
                      <select
                        value={l.partTipo}
                        onChange={(e) => atualizar(i, { partTipo: e.target.value as Linha["partTipo"] })}
                        className="rounded-md border border-stone-200 px-1 py-1 text-xs"
                      >
                        <option value="fixa">R$</option>
                        <option value="percentual">% FIPE</option>
                      </select>
                      <input value={l.partValor} onChange={(e) => atualizar(i, { partValor: e.target.value })} className={celula} />
                    </div>
                  </td>
                  <td className="px-2 py-1.5">
                    <input value={l.adesao} placeholder="padrão" onChange={(e) => atualizar(i, { adesao: e.target.value })} className={celula} />
                  </td>
                  <td className="px-2 py-1.5 text-center">
                    <input type="checkbox" checked={l.rastreador} onChange={(e) => atualizar(i, { rastreador: e.target.checked })} className="accent-marca-600" />
                  </td>
                  <td className="px-2 py-1.5">
                    <button type="button" onClick={() => remover(i)} className="rounded px-2 py-1 text-red-600 hover:bg-red-50" aria-label="Remover faixa">
                      ✕
                    </button>
                  </td>
                </tr>
              ),
            )}
          </tbody>
        </table>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <button type="button" onClick={adicionar} className="text-sm font-semibold text-marca-700 hover:underline">
          + Adicionar faixa
        </button>
        <span className="text-xs text-stone-500">
          As duas pontas são da faixa. Mensalidade vazia = o plano não aparece nessa faixa.
        </span>
        {erroConversao >= 0 && (
          <span className="text-sm text-red-700">Corrija o campo {String(convertidas[erroConversao])} na linha destacada.</span>
        )}
      </div>
    </FormAcao>
  );
}
