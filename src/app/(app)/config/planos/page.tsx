import Link from "next/link";
import { Cartao, TituloPagina } from "@/components/ui";
import type { Adicional, Plano, Servico } from "@/lib/motor/tipos";
import { criarClienteServidor } from "@/lib/supabase/server";
import { EditorPlano } from "./EditorPlano";

export const metadata = { title: "Planos" };

export default async function Planos({ searchParams }: { searchParams: Promise<{ plano?: string }> }) {
  const { plano: planoId } = await searchParams;
  const supabase = await criarClienteServidor();
  const [{ data: planos }, { data: regionais }, { data: servicos }, { data: adicionais }] = await Promise.all([
    supabase.from("planos").select("*").order("ordem"),
    supabase.from("regionais").select("id, nome").order("nome"),
    supabase.from("servicos").select("*").order("nome"),
    supabase.from("adicionais").select("*").order("nome"),
  ]);
  const novo = planoId === "novo";
  const atual = novo ? null : ((planos ?? []).find((p) => p.id === planoId) ?? planos?.[0] ?? null);

  return (
    <>
      <TituloPagina titulo="Planos" sub="O que cada plano inclui em cada regional e os adicionais que oferece." />
      <div className="mb-4 flex flex-wrap gap-2">
        {planos?.map((p) => (
          <Link
            key={p.id}
            href={`/config/planos?plano=${p.id}`}
            className={`rounded-xl px-4 py-2 text-sm font-semibold ${
              !novo && atual?.id === p.id ? "bg-marca-700 text-white" : "bg-white ring-1 ring-stone-200 hover:bg-stone-50"
            }`}
          >
            {p.nome}
          </Link>
        ))}
        <Link
          href="/config/planos?plano=novo"
          className={`rounded-xl px-4 py-2 text-sm font-semibold ${novo ? "bg-marca-700 text-white" : "text-marca-700 ring-1 ring-dashed ring-marca-300"}`}
        >
          + Novo plano
        </Link>
      </div>
      <Cartao>
        <EditorPlano
          key={atual?.id ?? "novo"}
          plano={atual as Plano | null}
          regionais={regionais ?? []}
          servicos={(servicos ?? []) as Servico[]}
          adicionais={(adicionais ?? []) as Adicional[]}
        />
      </Cartao>
    </>
  );
}
