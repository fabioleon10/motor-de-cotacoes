import Link from "next/link";
import { Aviso, BotaoLink, Cartao, Selo, TituloPagina } from "@/components/ui";
import { corEtapa, ETAPAS, formatarDataHora, hojeISO, nomeEtapa, numeroProposta } from "@/lib/comercial";
import { exigirPerfil } from "@/lib/sessao";
import { criarClienteServidor } from "@/lib/supabase/server";

export default async function Inicio({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const { erro } = await searchParams;
  const perfil = await exigirPerfil();
  const supabase = await criarClienteServidor();
  const hoje = hojeISO();

  const [{ data: negs }, { data: cotacoes }, { count: enviadas }] = await Promise.all([
    supabase.from("negociacoes").select("id, etapa, cliente_nome, veiculo_marca, veiculo_modelo, updated_at").order("updated_at", { ascending: false }).limit(1000),
    supabase.from("cotacoes").select("id, numero, criado_em, status, token, cliente, negociacao_id").order("criado_em", { ascending: false }).limit(200),
    supabase
      .from("negociacao_eventos")
      .select("id", { count: "exact", head: true })
      .like("descricao", "Proposta nº % enviada%")
      .gte("created_at", `${hoje}T00:00:00-03:00`),
  ]);

  const porEtapa = Object.fromEntries(ETAPAS.map((e) => [e.id, (negs ?? []).filter((n) => n.etapa === e.id).length]));
  const abertas = (porEtapa.novo_lead ?? 0) + (porEtapa.cotacao ?? 0) + (porEtapa.em_negociacao ?? 0);
  const cotacoesHoje = (cotacoes ?? []).filter(
    (c) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date(c.criado_em)) === hoje,
  ).length;

  const cards = [
    { rotulo: "Negociações abertas", valor: abertas, href: "/negociacoes" },
    { rotulo: "Cotações hoje", valor: cotacoesHoje, href: "/cotacoes" },
    { rotulo: "Propostas enviadas hoje", valor: enviadas ?? 0, href: "/cotacoes" },
    { rotulo: "Vendas", valor: porEtapa.venda ?? 0, href: "/negociacoes" },
  ];

  return (
    <>
      {erro === "sem_permissao" && (
        <div className="mb-4">
          <Aviso tipo="erro">A Configuração é só para administradores.</Aviso>
        </div>
      )}
      <TituloPagina
        titulo={`Olá, ${perfil.nome.split(" ")[0]}`}
        sub="O resumo do seu comercial."
        acoes={<BotaoLink href="/negociacoes/nova">+ Nova negociação</BotaoLink>}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map((c) => (
          <Link key={c.rotulo} href={c.href} className="rounded-2xl border border-stone-200 bg-white p-4 transition hover:border-marca-300">
            <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">{c.rotulo}</p>
            <p className="num mt-2 text-3xl font-extrabold text-marca-800">{c.valor}</p>
          </Link>
        ))}
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Cartao>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-bold">Movimentadas por último</h2>
            <Link href="/negociacoes" className="text-sm font-semibold text-marca-700 hover:underline">
              Ver funil
            </Link>
          </div>
          {!negs?.length ? (
            <p className="text-sm text-stone-500">
              Nenhuma negociação ainda.{" "}
              <Link href="/negociacoes/nova" className="font-semibold text-marca-700 underline">
                Comece a primeira
              </Link>
              .
            </p>
          ) : (
            <ul className="divide-y divide-stone-100">
              {negs.slice(0, 6).map((n) => (
                <li key={n.id}>
                  <Link href={`/negociacoes/${n.id}`} className="flex items-center justify-between gap-3 py-2.5 hover:bg-stone-50">
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold">{n.cliente_nome}</span>
                      <span className="block truncate text-xs text-stone-500">
                        {n.veiculo_marca} {n.veiculo_modelo}
                      </span>
                    </span>
                    <Selo cor={corEtapa(n.etapa)}>{nomeEtapa(n.etapa)}</Selo>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Cartao>
        <Cartao>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-bold">Últimas cotações</h2>
            <Link href="/cotacoes" className="text-sm font-semibold text-marca-700 hover:underline">
              Ver histórico
            </Link>
          </div>
          {!cotacoes?.length ? (
            <p className="text-sm text-stone-500">Nenhuma cotação gerada ainda.</p>
          ) : (
            <ul className="divide-y divide-stone-100">
              {cotacoes.slice(0, 6).map((c) => (
                <li key={c.id}>
                  <Link href={`/negociacoes/${c.negociacao_id}`} className="flex items-center justify-between gap-3 py-2.5 hover:bg-stone-50">
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold">
                        Nº {numeroProposta(c.numero)} · {(c.cliente as { nome: string }).nome}
                      </span>
                      <span className="block text-xs text-stone-500">{formatarDataHora(c.criado_em)}</span>
                    </span>
                    {c.status === "ok" ? <Selo cor="verde">Com planos</Selo> : <Selo cor="ambar">Fora da tabela</Selo>}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Cartao>
      </div>
    </>
  );
}
