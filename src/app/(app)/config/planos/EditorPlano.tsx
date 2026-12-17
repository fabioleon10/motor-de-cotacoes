"use client";

import { useState } from "react";
import { FormAcao } from "@/components/FormAcao";
import { Campo, classeInput } from "@/components/ui";
import { centavosParaTexto, reaisParaCentavos } from "@/lib/comercial";
import type { Adicional, ComposicaoRegional, Plano, Servico } from "@/lib/motor/tipos";
import { salvarPlano } from "../actions";

export function EditorPlano({
  plano,
  regionais,
  servicos,
  adicionais,
}: {
  plano: Plano | null;
  regionais: { id: string; nome: string }[];
  servicos: Servico[];
  adicionais: Adicional[];
}) {
  const [composicao, setComposicao] = useState<Record<string, ComposicaoRegional>>(plano?.composicao ?? {});
  const [regAtiva, setRegAtiva] = useState(regionais[0]?.id ?? "");
  const [precosTexto, setPrecosTexto] = useState<Record<string, string>>({});

  const comp: ComposicaoRegional = composicao[regAtiva] ?? { servicos: [], adicionais: [] };
  const setComp = (c: ComposicaoRegional) => setComposicao((m) => ({ ...m, [regAtiva]: c }));

  const temServico = (id: string) => comp.servicos.some((s) => s.servico === id);
  const alternarServico = (id: string) =>
    setComp({
      ...comp,
      servicos: temServico(id) ? comp.servicos.filter((s) => s.servico !== id) : [...comp.servicos, { servico: id }],
    });
  const mudarDetalhe = (id: string, detalhe: string) =>
    setComp({ ...comp, servicos: comp.servicos.map((s) => (s.servico === id ? { ...s, detalhe: detalhe || undefined } : s)) });
  const mover = (i: number, d: -1 | 1) => {
    const arr = [...comp.servicos];
    const j = i + d;
    if (j < 0 || j >= arr.length) return;
    [arr[i], arr[j]] = [arr[j], arr[i]];
    setComp({ ...comp, servicos: arr });
  };

  const adicionalNoPlano = (id: string) => comp.adicionais.find((a) => a.adicional === id);
  const alternarAdicional = (a: Adicional) =>
    setComp({
      ...comp,
      adicionais: adicionalNoPlano(a.id)
        ? comp.adicionais.filter((x) => x.adicional !== a.id)
        : [...comp.adicionais, { adicional: a.id, preco_centavos: a.preco_centavos }],
    });
  const mudarPreco = (id: string, texto: string) => {
    setPrecosTexto((m) => ({ ...m, [`${regAtiva}:${id}`]: texto }));
    const c = reaisParaCentavos(texto || "0");
    if (c == null) return;
    setComp({ ...comp, adicionais: comp.adicionais.map((x) => (x.adicional === id ? { ...x, preco_centavos: c } : x)) });
  };

  const copiarDe = (origem: string) => {
    if (!origem || !composicao[origem]) return;
    setComp(structuredClone(composicao[origem]));
  };

  const nomeServico = new Map(servicos.map((s) => [s.id, s.nome]));

  return (
    <FormAcao acao={salvarPlano} textoBotao={plano ? "Salvar plano" : "Criar plano"}>
      {plano && <input type="hidden" name="id" value={plano.id} />}
      <input type="hidden" name="composicao" value={JSON.stringify(composicao)} />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Campo rotulo="Nome">
          <input name="nome" defaultValue={plano?.nome} required className={classeInput} />
        </Campo>
        <Campo rotulo="Descrição" className="lg:col-span-2">
          <input name="descricao" defaultValue={plano?.descricao} className={classeInput} />
        </Campo>
        <div className="grid grid-cols-2 gap-3">
          <Campo rotulo="Veículo">
            <select name="tipo_veiculo" defaultValue={plano?.tipo_veiculo ?? "carro"} className={classeInput}>
              <option value="carro">Carro</option>
              <option value="moto">Moto</option>
              <option value="caminhao">Caminhão</option>
            </select>
          </Campo>
          <Campo rotulo="Ordem">
            <input name="ordem" type="number" defaultValue={plano?.ordem ?? 100} className={classeInput} />
          </Campo>
        </div>
      </div>

      <p className="mt-4 mb-1 text-xs font-semibold uppercase tracking-wide text-stone-600">Vendido nas regionais</p>
      <div className="flex flex-wrap gap-1.5">
        {regionais.map((r) => (
          <label key={r.id} className="flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-sm ring-1 ring-stone-200">
            <input type="checkbox" name="regionais" value={r.id} defaultChecked={plano?.regionais.includes(r.id) ?? true} className="accent-marca-600" />
            {r.nome}
          </label>
        ))}
      </div>
      <p className="mt-1 text-xs text-stone-500">
        O preço de cada faixa fica em Tabelas de preços: o plano só aparece onde tem mensalidade na faixa.
      </p>

      <div className="mt-6 rounded-2xl bg-stone-50 p-3 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1">
            {regionais.map((r) => (
              <button
                type="button"
                key={r.id}
                onClick={() => setRegAtiva(r.id)}
                className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${
                  regAtiva === r.id ? "bg-marca-700 text-white" : "bg-white text-stone-700 ring-1 ring-stone-200"
                }`}
              >
                {r.nome}
              </button>
            ))}
          </div>
          <select onChange={(e) => (copiarDe(e.target.value), (e.target.value = ""))} className={`${classeInput} w-auto`} defaultValue="">
            <option value="">Copiar composição de…</option>
            {regionais
              .filter((r) => r.id !== regAtiva)
              .map((r) => (
                <option key={r.id} value={r.id}>
                  {r.nome}
                </option>
              ))}
          </select>
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <div>
            <h3 className="mb-2 text-sm font-bold">Serviços incluídos ({comp.servicos.length}) — na ordem da proposta</h3>
            <ol className="space-y-1.5">
              {comp.servicos.map((s, i) => (
                <li key={s.servico} className="rounded-lg bg-white p-2 ring-1 ring-stone-200">
                  <div className="flex items-start justify-between gap-2 text-sm">
                    <span className="font-medium">{nomeServico.get(s.servico) ?? s.servico}</span>
                    <span className="flex shrink-0 gap-1">
                      <button type="button" onClick={() => mover(i, -1)} className="rounded px-1.5 text-stone-500 hover:bg-stone-100" aria-label="Subir">
                        ↑
                      </button>
                      <button type="button" onClick={() => mover(i, 1)} className="rounded px-1.5 text-stone-500 hover:bg-stone-100" aria-label="Descer">
                        ↓
                      </button>
                      <button type="button" onClick={() => alternarServico(s.servico)} className="rounded px-1.5 text-red-600 hover:bg-red-50" aria-label="Remover">
                        ✕
                      </button>
                    </span>
                  </div>
                  <input
                    value={s.detalhe ?? ""}
                    onChange={(e) => mudarDetalhe(s.servico, e.target.value)}
                    placeholder="Detalhe (opcional), ex.: 500km de ida e 500km de volta"
                    className="mt-1 w-full rounded-md border border-stone-200 px-2 py-1 text-xs"
                  />
                </li>
              ))}
            </ol>
            {servicos.some((s) => !temServico(s.id)) && (
              <select
                className={`${classeInput} mt-2`}
                value=""
                onChange={(e) => e.target.value && alternarServico(e.target.value)}
              >
                <option value="">+ Incluir serviço…</option>
                {servicos
                  .filter((s) => !temServico(s.id))
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nome}
                    </option>
                  ))}
              </select>
            )}
          </div>

          <div>
            <h3 className="mb-2 text-sm font-bold">Adicionais oferecidos nesta regional</h3>
            <div className="space-y-1.5">
              {adicionais.map((a) => {
                const noPlano = adicionalNoPlano(a.id);
                return (
                  <div key={a.id} className="flex items-center justify-between gap-2 rounded-lg bg-white p-2 text-sm ring-1 ring-stone-200">
                    <label className="flex items-center gap-2">
                      <input type="checkbox" checked={!!noPlano} onChange={() => alternarAdicional(a)} className="accent-marca-600" />
                      {a.nome}
                    </label>
                    {noPlano && (
                      <span className="flex items-center gap-1 text-xs text-stone-500">
                        R$
                        <input
                          value={precosTexto[`${regAtiva}:${a.id}`] ?? centavosParaTexto(noPlano.preco_centavos)}
                          onChange={(e) => mudarPreco(a.id, e.target.value)}
                          inputMode="decimal"
                          className="num w-20 rounded-md border border-stone-200 px-2 py-1 text-right text-sm text-tinta"
                        />
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </FormAcao>
  );
}
