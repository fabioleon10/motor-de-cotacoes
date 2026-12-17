import Link from "next/link";
import { AcoesProposta } from "@/components/AcoesProposta";
import { Selo, TituloPagina, Vazio } from "@/components/ui";
import { formatarDataHora, hojeISO, numeroProposta } from "@/lib/comercial";
import type { ResultadoCotacao } from "@/lib/motor/tipos";
import { formatarBRL, formatarData } from "@/lib/motor/util";
import { criarClienteServidor } from "@/lib/supabase/server";

export const metadata = { title: "Histórico e propostas" };

export default async function Historico({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  const supabase = await criarClienteServidor();
  const { data: cotacoes } = await supabase
    .from("cotacoes")
    .select("*")
    .order("criado_em", { ascending: false })
    .limit(300);
  const hoje = hojeISO();
  const termo = (q ?? "").toLowerCase().trim();
  const lista = (cotacoes ?? []).filter((c) => {
    if (!termo) return true;
    const txt = `${numeroProposta(c.numero)} ${c.cliente?.nome} ${c.veiculo?.marca} ${c.veiculo?.modelo} ${c.veiculo?.placa ?? ""}`.toLowerCase();
    return txt.includes(termo);
  });

  return (
    <>
      <TituloPagina titulo="Histórico e propostas" sub="Cada cotação é um retrato: não muda, mesmo que a tabela mude depois." />
      <form className="mb-4">
        <input
          name="q"
          defaultValue={q}
          placeholder="Buscar por nº, cliente, veículo ou placa…"
          className="w-full max-w-sm rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm"
        />
      </form>
      {!lista.length ? (
        <Vazio>Nenhuma cotação encontrada.</Vazio>
      ) : (
        <div className="space-y-3">
          {lista.map((c) => {
            const r = c.resultado as ResultadoCotacao;
            const escolhido = r.status === "ok" ? r.planos.find((p) => p.selecionado) : null;
            const vencida = c.valida_ate && c.valida_ate < hoje;
            return (
              <div key={c.id} className="rounded-2xl border border-stone-200 bg-white p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 font-bold">
                      Nº {numeroProposta(c.numero)} · {c.cliente?.nome}
                      {c.status === "ok" ? (
                        vencida ? (
                          <Selo cor="vermelho">Vencida em {formatarData(c.valida_ate)}</Selo>
                        ) : (
                          <Selo cor="verde">Válida até {formatarData(c.valida_ate)}</Selo>
                        )
                      ) : (
                        <Selo cor="ambar">Fora da tabela</Selo>
                      )}
                    </p>
                    <p className="truncate text-sm text-stone-600">
                      {c.veiculo?.marca} {c.veiculo?.modelo} {c.veiculo?.ano ?? ""} · FIPE{" "}
                      {formatarBRL(c.veiculo?.valor_fipe_centavos ?? 0)} · {c.veiculo?.uf}
                    </p>
                    <p className="num mt-1 text-sm">
                      {r.status === "ok"
                        ? r.planos
                            .map((p) => `${p.nome} ${formatarBRL(p.mensalidade_final_centavos)}${p.selecionado ? " ✓" : ""}`)
                            .join(" · ")
                        : r.status === "fora_da_tabela"
                          ? r.mensagem
                          : ""}
                    </p>
                    <p className="mt-1 text-xs text-stone-500">
                      {formatarDataHora(c.criado_em)} · {c.vendedor?.nome} · {c.tabela_nome ?? c.tabela}
                      {escolhido && <> · escolhido: {escolhido.nome}</>} ·{" "}
                      <Link href={`/negociacoes/${c.negociacao_id}`} className="font-semibold text-marca-700 hover:underline">
                        abrir negociação
                      </Link>
                    </p>
                  </div>
                  {c.status === "ok" && (
                    <AcoesProposta
                      token={c.token}
                      numero={c.numero}
                      negociacaoId={c.negociacao_id}
                      clienteNome={c.cliente?.nome ?? ""}
                      clienteCelular={c.cliente?.celular ?? ""}
                      compacto
                    />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
