"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { Aviso, Botao, classeInput, Selo } from "@/components/ui";
import { centavosParaTexto, reaisParaCentavos } from "@/lib/comercial";
import type { ResultadoCotacao } from "@/lib/motor/tipos";
import { formatarBRL } from "@/lib/motor/util";
import { gerarCotacao, simular, type Ajustes } from "../actions";

const NOMES_CATEGORIA: Record<string, string> = {
  carro: "Carro",
  importado: "Importado",
  caminhonete_especial: "Caminhonete / especial",
  van: "Van",
  moto: "Moto",
  caminhao: "Caminhão",
};

export function Cotador({ negociacaoId, hoje }: { negociacaoId: string; hoje: string }) {
  const [ajustes, setAjustes] = useState<Ajustes>({ data: hoje, plano: null, adicionais: {}, adesoes: {}, cupom_pct: null });
  const [resultado, setResultado] = useState<ResultadoCotacao | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [gerando, iniciarGeracao] = useTransition();
  const [gerada, setGerada] = useState<{ token: string; numero: number } | null>(null);
  const [erroGerar, setErroGerar] = useState<string | null>(null);
  const [adesaoTexto, setAdesaoTexto] = useState<Record<string, string>>({});
  const seq = useRef(0);

  useEffect(() => {
    const meu = ++seq.current;
    setCarregando(true);
    const t = setTimeout(async () => {
      try {
        const r = await simular(negociacaoId, ajustes);
        if (meu === seq.current) setResultado(r);
      } catch (e) {
        if (meu === seq.current)
          setResultado({ status: "erro", codigo: "entrada_invalida", mensagem: (e as Error).message });
      } finally {
        if (meu === seq.current) setCarregando(false);
      }
    }, 150);
    return () => clearTimeout(t);
  }, [negociacaoId, ajustes]);

  const mudar = (p: Partial<Ajustes>) => {
    setGerada(null);
    setErroGerar(null);
    setAjustes((a) => ({ ...a, ...p }));
  };

  const alternarAdicional = (plano: string, id: string) => {
    const atuais = new Set(ajustes.adicionais[plano] ?? []);
    if (atuais.has(id)) atuais.delete(id);
    else atuais.add(id);
    mudar({ adicionais: { ...ajustes.adicionais, [plano]: [...atuais] } });
  };

  const combinarAdesao = (plano: string, texto: string) => {
    setAdesaoTexto((m) => ({ ...m, [plano]: texto }));
    const adesoes = { ...ajustes.adesoes };
    const c = reaisParaCentavos(texto);
    if (texto.trim() === "" || c == null) delete adesoes[plano];
    else adesoes[plano] = c;
    mudar({ adesoes });
  };

  const gerar = () =>
    iniciarGeracao(async () => {
      setErroGerar(null);
      const r = await gerarCotacao(negociacaoId, ajustes);
      if ("erro" in r) setErroGerar(r.erro);
      else setGerada({ token: r.token, numero: r.numero });
    });

  const outraData = ajustes.data !== hoje;
  const barraData = (
    <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
      <label htmlFor="data-cotacao" className="font-semibold text-stone-700">
        Data da cotação
      </label>
      <input
        id="data-cotacao"
        type="date"
        value={ajustes.data ?? hoje}
        onChange={(e) => mudar({ data: e.target.value || hoje })}
        className="rounded-lg border border-stone-300 bg-white px-2 py-1 text-sm"
      />
      {outraData ? (
        <>
          <Selo cor="ambar">Usando a tabela vigente em {ajustes.data?.split("-").reverse().join("/")}</Selo>
          <button onClick={() => mudar({ data: hoje })} className="text-xs font-semibold text-marca-700 underline">
            voltar pra hoje
          </button>
        </>
      ) : (
        <span className="text-xs text-stone-500">Hoje. Mude só pra conferir uma tabela de outra data.</span>
      )}
    </div>
  );

  if (!resultado)
    return (
      <>
        {barraData}
        <div className="h-48 animate-pulse rounded-2xl bg-stone-200" />
      </>
    );

  if (resultado.status === "erro") {
    const precisaEstado = ["uf_obrigatoria", "uf_sem_regional", "regional_fora_da_base"].includes(resultado.codigo);
    return (
      <>
        {barraData}
        <Aviso tipo="erro">
          <strong>Não dá pra cotar:</strong> {resultado.mensagem}.
          {precisaEstado && (
            <>
              {" "}
              <Link href={`/negociacoes/${negociacaoId}/editar`} className="font-semibold underline">
                Informar/revisar o estado de circulação
              </Link>
            </>
          )}
          {resultado.codigo === "plano_indisponivel" && (
            <Botao variante="secundario" tamanho="sm" className="ml-2" onClick={() => mudar({ plano: null })}>
              Limpar plano
            </Botao>
          )}
        </Aviso>
      </>
    );
  }

  if (resultado.status === "fora_da_tabela") {
    return (
      <div className="space-y-4">
        {barraData}
        <div className="rounded-2xl border border-ambar-300 bg-ambar-100 p-5">
          <Selo cor="ambar">Fora da tabela</Selo>
          <p className="mt-2 text-lg font-bold text-tinta">{resultado.mensagem}</p>
          <p className="mt-1 text-sm text-stone-700">
            Tabela {resultado.tabela}
            {resultado.categoria && <> · categoria {NOMES_CATEGORIA[resultado.categoria] ?? resultado.categoria}</>}
          </p>
          <p className="mt-3 text-sm text-stone-700">
            Não há plano pra oferecer. Grave a cotação mesmo assim: fica registrado o motivo no histórico da negociação.
          </p>
        </div>
        <BarraGerar gerando={gerando} gerada={gerada} erro={erroGerar} onGerar={gerar} negociacaoId={negociacaoId} fora />
      </div>
    );
  }

  const r = resultado;
  return (
    <div className={`space-y-4 transition ${carregando ? "opacity-70" : ""}`}>
      {barraData}
      <div className="flex flex-wrap items-center gap-2 text-xs text-stone-600">
        <Selo cor="marca">{NOMES_CATEGORIA[r.categoria] ?? r.categoria}</Selo>
        <span>
          Faixa {formatarBRL(r.faixa[0])} – {formatarBRL(r.faixa[1])}
        </span>
        <span>·</span>
        <span>Tabela {r.tabela}</span>
        {r.cobra_rastreador && <Selo cor="ambar">Exige rastreador</Selo>}
      </div>

      <div className={`grid gap-4 ${r.planos.length > 1 ? "md:grid-cols-2" : "md:max-w-xl"}`}>
        {r.planos.map((p) => {
          const escolhido = ajustes.plano === p.plano;
          return (
            <article
              key={p.plano}
              className={`flex flex-col rounded-2xl border-2 bg-white p-5 transition ${
                escolhido ? "border-marca-600 shadow-lg shadow-marca-900/10" : "border-stone-200"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-lg font-extrabold">{p.nome}</h3>
                  <p className="text-xs text-stone-500">{p.descricao}</p>
                </div>
                {escolhido && <Selo cor="marca">Escolhido</Selo>}
              </div>

              <div className="mt-4">
                <p className="num text-3xl font-extrabold tracking-tight text-marca-800">
                  {formatarBRL(p.mensalidade_final_centavos)}
                  <span className="text-sm font-medium text-stone-500">/mês</span>
                </p>
                {(p.adicionais_centavos > 0 || p.cupom_pct) && (
                  <p className="num mt-1 text-xs text-stone-500">
                    Tabela {formatarBRL(p.mensalidade_original_centavos)}
                    {p.adicionais_centavos > 0 && <> + adicionais {formatarBRL(p.adicionais_centavos)}</>}
                    {p.cupom_pct && <> − cupom {p.cupom_pct}%</>}
                  </p>
                )}
              </div>

              <dl className="num mt-4 grid grid-cols-2 gap-2 rounded-xl bg-stone-50 p-3 text-sm">
                <div>
                  <dt className="text-xs text-stone-500">Adesão</dt>
                  <dd className="font-semibold">
                    {formatarBRL(p.adesao_final_centavos)}
                    {p.adesao_final_centavos !== p.adesao_original_centavos && (
                      <span className="ml-1 text-xs font-normal text-stone-400 line-through">
                        {formatarBRL(p.adesao_original_centavos)}
                      </span>
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-stone-500">Participação</dt>
                  <dd className="font-semibold">
                    {formatarBRL(r.participacao.valor_centavos)}
                    {r.participacao.tipo === "percentual" && (
                      <span className="ml-1 text-xs font-normal text-stone-500">
                        {(r.participacao.bps! / 100).toLocaleString("pt-BR")}% FIPE
                      </span>
                    )}
                  </dd>
                </div>
              </dl>

              <details className="group mt-4">
                <summary className="cursor-pointer text-sm font-semibold text-marca-700">
                  {p.qtd_servicos} serviços incluídos
                </summary>
                <ul className="mt-2 space-y-1 text-sm text-stone-700">
                  {p.servicos.map((s, i) => (
                    <li key={i} className="flex gap-2">
                      <span className="text-marca-500">✓</span>
                      {s}
                    </li>
                  ))}
                </ul>
              </details>

              {p.adicionais_oferecidos.length > 0 && (
                <fieldset className="mt-4 border-t border-stone-100 pt-4">
                  <legend className="mb-2 text-xs font-semibold uppercase tracking-wide text-stone-600">Adicionais</legend>
                  <div className="space-y-1.5">
                    {p.adicionais_oferecidos.map((a) => (
                      <label key={a.id} className="flex cursor-pointer items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-sm hover:bg-stone-50">
                        <span className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={(ajustes.adicionais[p.plano] ?? []).includes(a.id)}
                            onChange={() => alternarAdicional(p.plano, a.id)}
                            className="h-4 w-4 accent-marca-600"
                          />
                          {a.nome}
                        </span>
                        <span className="num text-stone-600">
                          {a.preco_centavos ? `+ ${formatarBRL(a.preco_centavos)}` : "grátis"}
                        </span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              )}

              <div className="mt-4 border-t border-stone-100 pt-4">
                <label className="block text-xs font-semibold uppercase tracking-wide text-stone-600">
                  Adesão combinada (R$)
                  <input
                    inputMode="decimal"
                    placeholder={centavosParaTexto(p.adesao_original_centavos)}
                    value={adesaoTexto[p.plano] ?? ""}
                    onChange={(e) => combinarAdesao(p.plano, e.target.value)}
                    className={`${classeInput} num mt-1 font-normal normal-case`}
                  />
                </label>
              </div>

              <div className="mt-auto pt-5">
                <Botao
                  variante={escolhido ? "primario" : "secundario"}
                  className="w-full"
                  onClick={() => mudar({ plano: escolhido ? null : p.plano })}
                >
                  {escolhido ? "✓ Plano escolhido" : "Escolher este plano"}
                </Botao>
              </div>
            </article>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-stone-200 bg-white p-4">
        <span className="text-sm font-semibold">Cupom de desconto</span>
        <div className="flex gap-1.5">
          {[null, 5, 10, 15].map((c) => (
            <button
              key={String(c)}
              onClick={() => mudar({ cupom_pct: c })}
              className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${
                ajustes.cupom_pct === c ? "bg-marca-700 text-white" : "bg-stone-100 text-stone-700 hover:bg-stone-200"
              }`}
            >
              {c ? `${c}%` : "Sem"}
            </button>
          ))}
        </div>
        <span className="text-xs text-stone-500">Só na mensalidade. Não mexe na adesão nem na participação.</span>
      </div>

      <BarraGerar
        gerando={gerando || carregando}
        gerada={gerada}
        erro={erroGerar}
        onGerar={gerar}
        negociacaoId={negociacaoId}
        semPlano={!ajustes.plano}
      />
    </div>
  );
}

function BarraGerar({
  gerando,
  gerada,
  erro,
  onGerar,
  fora,
  semPlano,
}: {
  gerando: boolean;
  gerada: { token: string; numero: number } | null;
  erro: string | null;
  onGerar: () => void;
  negociacaoId: string;
  fora?: boolean;
  semPlano?: boolean;
}) {
  if (gerada) {
    return (
      <Aviso tipo="ok">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span>
            <strong>Cotação nº {String(gerada.numero).padStart(6, "0")} gravada.</strong>{" "}
            {fora ? "Registrada sem planos, com o motivo." : "A proposta já está pronta pra enviar."}
          </span>
          {!fora && (
            <Link href={`/p/${gerada.token}`} target="_blank" className="font-semibold text-marca-800 underline">
              Abrir proposta ↗
            </Link>
          )}
        </div>
      </Aviso>
    );
  }
  return (
    <div className="sticky bottom-3 z-10 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-marca-900 p-4 text-white shadow-xl">
      <p className="text-sm text-marca-100">
        {fora
          ? "Grave pra registrar que o veículo está fora da tabela."
          : semPlano
            ? "Dica: escolha o plano que o cliente prefere — ele aparece destacado na proposta."
            : "Ao gerar, a cotação ganha número e não muda mais, mesmo que a tabela mude."}
      </p>
      {erro && <p className="w-full text-sm text-red-300">{erro}</p>}
      <Botao variante="ambar" onClick={onGerar} disabled={gerando}>
        {gerando ? "Gravando…" : fora ? "Gravar fora da tabela" : "Gerar cotação e proposta"}
      </Botao>
    </div>
  );
}
