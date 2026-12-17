import { FormAcao } from "@/components/FormAcao";
import { Cartao, Campo, classeInput, TituloPagina } from "@/components/ui";
import { centavosParaTexto } from "@/lib/comercial";
import { criarClienteServidor } from "@/lib/supabase/server";
import { salvarAdicional } from "../actions";

export const metadata = { title: "Adicionais" };

type Adicional = { id: string; nome: string; preco_centavos: number; conflita_com: string[] };

function Campos({ a, todos }: { a?: Adicional; todos: Adicional[] }) {
  return (
    <>
      {a && <input type="hidden" name="id" value={a.id} />}
      <div className="grid gap-3 sm:grid-cols-[1fr_160px]">
        <Campo rotulo="Nome">
          <input name="nome" defaultValue={a?.nome} required className={classeInput} />
        </Campo>
        <Campo rotulo="Preço padrão (R$/mês)">
          <input name="preco" defaultValue={centavosParaTexto(a?.preco_centavos ?? 0)} inputMode="decimal" className={`${classeInput} num`} />
        </Campo>
      </div>
      <p className="mt-3 mb-1 text-xs font-semibold uppercase tracking-wide text-stone-600">Não pode ir junto com</p>
      <div className="flex flex-wrap gap-1.5">
        {todos
          .filter((o) => o.id !== a?.id)
          .map((o) => (
            <label key={o.id} className="flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-sm ring-1 ring-stone-200">
              <input type="checkbox" name="conflita_com" value={o.id} defaultChecked={a?.conflita_com.includes(o.id)} className="accent-marca-600" />
              {o.nome}
            </label>
          ))}
      </div>
    </>
  );
}

export default async function Adicionais() {
  const supabase = await criarClienteServidor();
  const { data } = await supabase.from("adicionais").select("*").order("nome");
  const todos = (data ?? []) as Adicional[];
  return (
    <>
      <TituloPagina
        titulo="Adicionais"
        sub="Serviços extras que somam na mensalidade. O preço cobrado em cada plano e regional é definido em Planos (este é o padrão sugerido)."
      />
      <div className="grid gap-4 lg:grid-cols-2">
        {todos.map((a) => (
          <Cartao key={a.id}>
            <FormAcao acao={salvarAdicional}>
              <Campos a={a} todos={todos} />
            </FormAcao>
          </Cartao>
        ))}
        <Cartao className="border-dashed">
          <h2 className="mb-3 font-bold">Novo adicional</h2>
          <FormAcao acao={salvarAdicional} textoBotao="Criar adicional">
            <Campos todos={todos} />
          </FormAcao>
        </Cartao>
      </div>
    </>
  );
}
