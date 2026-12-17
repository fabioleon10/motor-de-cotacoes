import Link from "next/link";
import { Cartao, Selo, TituloPagina } from "@/components/ui";
import { hojeISO } from "@/lib/comercial";
import { formatarBRL, formatarData } from "@/lib/motor/util";
import { criarClienteServidor } from "@/lib/supabase/server";

export const metadata = { title: "Tabelas de preços" };

export default async function Tabelas() {
  const supabase = await criarClienteServidor();
  const [{ data: tabelas }, { data: regionais }, { data: faixas }] = await Promise.all([
    supabase.from("tabelas").select("*").order("vigente_de", { ascending: false }),
    supabase.from("regionais").select("id, nome").order("nome"),
    supabase.from("faixas").select("tabela_id").limit(5000),
  ]);
  const hoje = hojeISO();
  const qtd = new Map<string, number>();
  for (const f of faixas ?? []) qtd.set(f.tabela_id, (qtd.get(f.tabela_id) ?? 0) + 1);

  return (
    <>
      <TituloPagina
        titulo="Tabelas de preços"
        sub="Cada regional tem tabelas com vigência. A cotação usa a vigente na data; se mais de uma servir, a de início mais recente."
      />
      <div className="space-y-5">
        {regionais?.map((r) => {
          const ts = (tabelas ?? []).filter((t) => t.regional === r.id);
          const vigente = ts
            .filter((t) => t.vigente_de <= hoje && (!t.vigente_ate || hoje <= t.vigente_ate))
            .sort((a, b) => (a.vigente_de < b.vigente_de ? 1 : -1))[0];
          return (
            <section key={r.id}>
              <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-stone-500">{r.nome}</h2>
              <div className="grid gap-3 md:grid-cols-2">
                {ts.map((t) => (
                  <Link key={t.id} href={`/config/tabelas/${t.id}`}>
                    <Cartao className="transition hover:border-marca-300">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-bold">{t.nome}</p>
                        {t.id === vigente?.id ? (
                          <Selo cor="verde">Vigente hoje</Selo>
                        ) : t.vigente_de > hoje ? (
                          <Selo cor="azul">Futura</Selo>
                        ) : (
                          <Selo>Encerrada</Selo>
                        )}
                      </div>
                      <p className="num mt-1 text-sm text-stone-600">
                        {formatarData(t.vigente_de)} → {t.vigente_ate ? formatarData(t.vigente_ate) : "sem fim"} ·{" "}
                        {qtd.get(t.id) ?? 0} faixas · adesão {formatarBRL(t.adesao_padrao_centavos)}
                      </p>
                    </Cartao>
                  </Link>
                ))}
                {!ts.length && <p className="text-sm text-ambar-700">Sem tabela: essa regional não cota.</p>}
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}
