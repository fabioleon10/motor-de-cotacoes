import Link from "next/link";
import { notFound } from "next/navigation";
import { FormAcao } from "@/components/FormAcao";
import { Cartao, Campo, classeInput } from "@/components/ui";
import type { Faixa } from "@/lib/motor/tipos";
import { criarClienteServidor } from "@/lib/supabase/server";
import { novaVersaoTabela } from "../../actions";
import { EditorTabela } from "./EditorTabela";

export default async function PaginaTabela({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await criarClienteServidor();
  const [{ data: t }, { data: faixas }, { data: planos }, { data: categorias }] = await Promise.all([
    supabase.from("tabelas").select("*").eq("id", id).maybeSingle(),
    supabase.from("faixas").select("*").eq("tabela_id", id).order("ordem"),
    supabase.from("planos").select("id, nome").order("ordem"),
    supabase.from("categorias").select("id, nome").order("nome"),
  ]);
  if (!t) notFound();

  return (
    <>
      <Link href="/config/tabelas" className="text-sm font-semibold text-marca-700 hover:underline">
        ← Tabelas de preços
      </Link>
      <h1 className="mt-1 mb-1 text-2xl font-extrabold tracking-tight sm:text-3xl">{t.nome}</h1>
      <p className="mb-5 text-sm text-stone-600">
        Alterar aqui vale para as próximas cotações. As cotações já geradas não mudam. Para um reajuste com data,
        crie uma nova versão.
      </p>

      <EditorTabela
        tabela={t}
        faixas={(faixas ?? []).map(
          (f): Faixa => ({
            categoria: f.categoria,
            fipe_de_centavos: Number(f.fipe_de_centavos),
            fipe_ate_centavos: Number(f.fipe_ate_centavos),
            adesao_centavos: f.adesao_centavos,
            participacao: f.participacao,
            cobra_rastreador: f.cobra_rastreador,
            mensalidades: f.mensalidades,
          }),
        )}
        planos={planos ?? []}
        categorias={categorias ?? []}
      />

      <Cartao className="mt-6 border-dashed">
        <h2 className="font-bold">Nova versão desta tabela (reajuste)</h2>
        <p className="mb-3 text-sm text-stone-600">
          Copia todas as faixas para uma nova tabela que começa na data escolhida. Esta tabela passa a terminar na
          véspera. Depois é só ajustar os valores na nova.
        </p>
        <FormAcao acao={novaVersaoTabela} textoBotao="Criar nova versão">
          <input type="hidden" name="origem" value={t.id} />
          <Campo rotulo="Começa em" className="max-w-xs">
            <input type="date" name="vigente_de" required className={classeInput} />
          </Campo>
        </FormAcao>
      </Cartao>
    </>
  );
}
