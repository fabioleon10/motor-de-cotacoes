import { FormAcao } from "@/components/FormAcao";
import { Cartao, Campo, classeInput, TituloPagina } from "@/components/ui";
import { criarClienteServidor } from "@/lib/supabase/server";
import { salvarBase } from "../actions";

export const metadata = { title: "Bases" };

type Base = { id: string; nome: string; publico: string | null; regionais: string[] };

function CamposBase({ b, regionais }: { b?: Base; regionais: { id: string; nome: string }[] }) {
  return (
    <>
      {b && <input type="hidden" name="id" value={b.id} />}
      <div className="grid gap-3 sm:grid-cols-2">
        <Campo rotulo="Nome">
          <input name="nome" defaultValue={b?.nome} required className={classeInput} />
        </Campo>
        <Campo rotulo="Público">
          <select name="publico" defaultValue={b?.publico ?? "interno"} className={classeInput}>
            <option value="interno">Interno</option>
            <option value="externo">Externo</option>
          </select>
        </Campo>
      </div>
      <p className="mt-3 mb-1 text-xs font-semibold uppercase tracking-wide text-stone-600">Regionais que atende</p>
      <div className="flex flex-wrap gap-1.5">
        {regionais.map((r) => (
          <label key={r.id} className="flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-sm ring-1 ring-stone-200">
            <input type="checkbox" name="regionais" value={r.id} defaultChecked={b?.regionais.includes(r.id)} className="accent-marca-600" />
            {r.nome}
          </label>
        ))}
      </div>
    </>
  );
}

export default async function Bases() {
  const supabase = await criarClienteServidor();
  const [{ data: bases }, { data: regionais }] = await Promise.all([
    supabase.from("bases").select("*").order("nome"),
    supabase.from("regionais").select("id, nome").order("nome"),
  ]);
  return (
    <>
      <TituloPagina
        titulo="Bases"
        sub="Equipes de venda. Quem é de uma base só cota nas regionais que ela atende."
      />
      <div className="grid gap-4 lg:grid-cols-2">
        {bases?.map((b) => (
          <Cartao key={b.id}>
            <p className="mb-2 text-xs text-stone-500">id: {b.id}</p>
            <FormAcao acao={salvarBase}>
              <CamposBase b={b} regionais={regionais ?? []} />
            </FormAcao>
          </Cartao>
        ))}
        <Cartao className="border-dashed">
          <h2 className="mb-3 font-bold">Nova base</h2>
          <FormAcao acao={salvarBase} textoBotao="Criar base">
            <CamposBase regionais={regionais ?? []} />
          </FormAcao>
        </Cartao>
      </div>
    </>
  );
}
