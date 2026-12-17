import Link from "next/link";
import { notFound } from "next/navigation";
import { AcoesProposta } from "@/components/AcoesProposta";
import { SeletorEtapa } from "@/components/SeletorEtapa";
import { BotaoLink, Cartao, Selo } from "@/components/ui";
import {
  formatarCelular,
  formatarDataHora,
  formatarPlaca,
  hojeISO,
  linkWhatsApp,
  NOME_UF,
  numeroProposta,
} from "@/lib/comercial";
import type { ResultadoCotacao } from "@/lib/motor/tipos";
import { formatarBRL, formatarData } from "@/lib/motor/util";
import { criarClienteServidor } from "@/lib/supabase/server";
import { Cotador } from "./Cotador";

export default async function PaginaNegociacao({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await criarClienteServidor();
  const [{ data: neg }, { data: cotacoes }, { data: eventos }] = await Promise.all([
    supabase.from("negociacoes").select("*, vendedor:perfis(nome)").eq("id", id).maybeSingle(),
    supabase.from("cotacoes").select("*").eq("negociacao_id", id).order("criado_em", { ascending: false }),
    supabase.from("negociacao_eventos").select("*").eq("negociacao_id", id).order("created_at", { ascending: false }),
  ]);
  if (!neg) notFound();

  const fechada = neg.etapa === "venda" || neg.etapa === "perdida";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/negociacoes" className="text-sm font-semibold text-marca-700 hover:underline">
            ← Funil
          </Link>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">{neg.cliente_nome}</h1>
          <p className="text-sm text-stone-600">
            Negociação #{neg.numero} · {neg.veiculo_marca} {neg.veiculo_modelo} {neg.veiculo_ano ?? ""}
          </p>
        </div>
        <BotaoLink href={`/negociacoes/${id}/editar`} variante="secundario" tamanho="sm">
          Editar dados
        </BotaoLink>
      </div>

      <Cartao>
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-stone-500">Etapa do funil</p>
        <SeletorEtapa id={id} etapa={neg.etapa} />
        {neg.etapa === "perdida" && neg.motivo_perda && (
          <p className="mt-2 text-sm text-red-800">Motivo: {neg.motivo_perda}</p>
        )}
      </Cartao>

      <div className="grid gap-4 md:grid-cols-2">
        <Cartao>
          <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">Cliente</p>
          <p className="mt-1 font-bold">{neg.cliente_nome}</p>
          <p className="text-sm text-stone-700">
            <a href={linkWhatsApp(neg.cliente_celular)} target="_blank" className="text-marca-700 hover:underline">
              {formatarCelular(neg.cliente_celular)}
            </a>
            {neg.cliente_email && <> · {neg.cliente_email}</>}
          </p>
        </Cartao>
        <Cartao>
          <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">Veículo</p>
          <p className="mt-1 font-bold">
            {neg.veiculo_marca} {neg.veiculo_modelo}
          </p>
          <p className="num text-sm text-stone-700">
            {neg.veiculo_ano ?? "ano não informado"} · FIPE {formatarBRL(Number(neg.veiculo_fipe_centavos))} ·{" "}
            {neg.uf ? `circula em ${NOME_UF[neg.uf] ?? neg.uf}` : "estado não informado"}
            {neg.veiculo_placa && <> · {formatarPlaca(neg.veiculo_placa)}</>}
          </p>
        </Cartao>
      </div>

      {!fechada && (
        <section>
          <h2 className="mb-3 text-lg font-extrabold">Cotar</h2>
          <Cotador negociacaoId={id} hoje={hojeISO()} />
        </section>
      )}

      <section>
        <h2 className="mb-3 text-lg font-extrabold">Cotações geradas</h2>
        {!cotacoes?.length ? (
          <p className="text-sm text-stone-500">Nenhuma ainda. Escolha o plano acima e gere a cotação.</p>
        ) : (
          <div className="space-y-3">
            {cotacoes.map((c) => {
              const r = c.resultado as ResultadoCotacao;
              const plano = r.status === "ok" ? (r.planos.find((p) => p.selecionado) ?? null) : null;
              const vencida = c.valida_ate && c.valida_ate < new Date().toISOString().slice(0, 10);
              return (
                <Cartao key={c.id}>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-bold">
                        Nº {numeroProposta(c.numero)}{" "}
                        {c.status === "ok" ? (
                          vencida ? <Selo cor="vermelho">Vencida</Selo> : <Selo cor="verde">Válida até {formatarData(c.valida_ate)}</Selo>
                        ) : (
                          <Selo cor="ambar">Fora da tabela</Selo>
                        )}
                      </p>
                      <p className="num text-sm text-stone-600">
                        {formatarDataHora(c.criado_em)} ·{" "}
                        {r.status === "ok"
                          ? plano
                            ? `${plano.nome} ${formatarBRL(plano.mensalidade_final_centavos)}/mês`
                            : r.planos.map((p) => `${p.nome} ${formatarBRL(p.mensalidade_final_centavos)}`).join(" · ")
                          : r.status === "fora_da_tabela"
                            ? r.mensagem
                            : ""}
                      </p>
                    </div>
                    {c.status === "ok" && (
                      <AcoesProposta
                        token={c.token}
                        numero={c.numero}
                        negociacaoId={id}
                        clienteNome={neg.cliente_nome}
                        clienteCelular={neg.cliente_celular}
                        compacto
                      />
                    )}
                  </div>
                </Cartao>
              );
            })}
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-lg font-extrabold">Histórico</h2>
        <ol className="space-y-2 border-l-2 border-marca-100 pl-4">
          {eventos?.map((e) => (
            <li key={e.id} className="text-sm">
              <span className="font-semibold">{e.descricao}</span>
              <span className="text-stone-500">
                {" "}
                · {e.autor_nome} · {formatarDataHora(e.created_at)}
              </span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
