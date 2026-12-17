import Link from "next/link";
import { BotaoLink, TituloPagina } from "@/components/ui";
import { ETAPAS, formatarCelular } from "@/lib/comercial";
import { formatarBRL } from "@/lib/motor/util";
import { exigirPerfil } from "@/lib/sessao";
import { criarClienteServidor } from "@/lib/supabase/server";

export const metadata = { title: "Funil" };

const COR_COLUNA: Record<string, string> = {
  novo_lead: "border-t-stone-400",
  cotacao: "border-t-sky-500",
  em_negociacao: "border-t-ambar-400",
  venda: "border-t-emerald-500",
  perdida: "border-t-red-400",
};

export default async function Funil({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  const perfil = await exigirPerfil();
  const supabase = await criarClienteServidor();
  let consulta = supabase
    .from("negociacoes")
    .select("id, numero, etapa, cliente_nome, cliente_celular, veiculo_marca, veiculo_modelo, veiculo_ano, veiculo_fipe_centavos, uf, updated_at, vendedor:perfis(nome)")
    .order("updated_at", { ascending: false })
    .limit(500);
  if (q) consulta = consulta.or(`cliente_nome.ilike.%${q.replace(/[%,()]/g, "")}%,veiculo_placa.ilike.%${q.replace(/[^A-Za-z0-9]/g, "")}%`);
  const { data: negs } = await consulta;

  return (
    <>
      <TituloPagina
        titulo="Funil"
        sub={perfil.papel === "admin" ? "Negociações de todos os vendedores." : "Suas negociações, da entrada até a venda."}
        acoes={<BotaoLink href="/negociacoes/nova">+ Nova negociação</BotaoLink>}
      />
      <form className="mb-4">
        <input
          name="q"
          defaultValue={q}
          placeholder="Buscar por cliente ou placa…"
          className="w-full max-w-sm rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm"
        />
      </form>

      <div className="-mx-4 overflow-x-auto px-4 pb-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0">
        <div className="grid min-w-[1050px] grid-cols-5 gap-3">
          {ETAPAS.map((e) => {
            const itens = (negs ?? []).filter((n) => n.etapa === e.id);
            return (
              <div key={e.id} className={`rounded-2xl border-t-4 bg-stone-100 p-2.5 ${COR_COLUNA[e.id]}`}>
                <div className="flex items-center justify-between px-1.5 pb-2">
                  <h2 className="text-sm font-bold">{e.nome}</h2>
                  <span className="rounded-full bg-white px-2 text-xs font-semibold text-stone-600">{itens.length}</span>
                </div>
                <div className="space-y-2">
                  {itens.map((n) => (
                    <Link
                      key={n.id}
                      href={`/negociacoes/${n.id}`}
                      className="block rounded-xl bg-white p-3 shadow-sm ring-1 ring-stone-200 transition hover:ring-marca-400"
                    >
                      <p className="truncate text-sm font-bold">{n.cliente_nome}</p>
                      <p className="truncate text-xs text-stone-600">
                        {n.veiculo_marca} {n.veiculo_modelo}
                      </p>
                      <p className="num mt-1 text-xs text-stone-500">
                        {formatarBRL(Number(n.veiculo_fipe_centavos))} · {n.uf}
                      </p>
                      <p className="mt-1 text-xs text-stone-400">{formatarCelular(n.cliente_celular)}</p>
                      {perfil.papel === "admin" && (
                        <p className="mt-1 truncate text-[11px] text-marca-600">
                          {(n.vendedor as unknown as { nome: string } | null)?.nome}
                        </p>
                      )}
                    </Link>
                  ))}
                  {!itens.length && <p className="px-1.5 py-4 text-center text-xs text-stone-400">Vazio</p>}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}
