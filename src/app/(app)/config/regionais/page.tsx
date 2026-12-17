import { FormAcao } from "@/components/FormAcao";
import { Cartao, Campo, classeInput, TituloPagina } from "@/components/ui";
import { UFS } from "@/lib/comercial";
import { criarClienteServidor } from "@/lib/supabase/server";
import { salvarRegional } from "../actions";

export const metadata = { title: "Regionais" };

function CamposRegional({ r, ocupadas }: { r?: { id: string; nome: string; ufs: string[] }; ocupadas: Map<string, string> }) {
  return (
    <>
      {r && <input type="hidden" name="id" value={r.id} />}
      <Campo rotulo="Nome">
        <input name="nome" defaultValue={r?.nome} required className={classeInput} />
      </Campo>
      <p className="mt-3 mb-1 text-xs font-semibold uppercase tracking-wide text-stone-600">Estados</p>
      <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-9">
        {UFS.map((u) => {
          const dono = ocupadas.get(u);
          const minha = r?.ufs.includes(u);
          return (
            <label
              key={u}
              title={dono && !minha ? `Já está em ${dono}` : undefined}
              className={`flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold ring-1 ${
                minha ? "bg-marca-50 ring-marca-300" : dono ? "text-stone-400 ring-stone-100" : "ring-stone-200"
              }`}
            >
              <input type="checkbox" name="ufs" value={u} defaultChecked={minha} className="accent-marca-600" />
              {u}
            </label>
          );
        })}
      </div>
    </>
  );
}

export default async function Regionais() {
  const supabase = await criarClienteServidor();
  const { data: regionais } = await supabase.from("regionais").select("*").order("nome");
  const ocupadas = new Map<string, string>();
  for (const r of regionais ?? []) for (const u of r.ufs) ocupadas.set(u, r.nome);
  const livres = UFS.filter((u) => !ocupadas.has(u));

  return (
    <>
      <TituloPagina
        titulo="Regionais"
        sub="A regional da cotação sai do estado onde o veículo circula. Cada estado pertence a uma regional só."
      />
      {livres.length > 0 && (
        <p className="mb-4 text-sm text-ambar-700">Estados sem regional (não cotam): {livres.join(", ")}</p>
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        {regionais?.map((r) => (
          <Cartao key={r.id}>
            <p className="mb-2 text-xs text-stone-500">id: {r.id}</p>
            <FormAcao acao={salvarRegional}>
              <CamposRegional r={r} ocupadas={ocupadas} />
            </FormAcao>
          </Cartao>
        ))}
        <Cartao className="border-dashed">
          <h2 className="mb-3 font-bold">Nova regional</h2>
          <FormAcao acao={salvarRegional} textoBotao="Criar regional">
            <CamposRegional ocupadas={ocupadas} />
          </FormAcao>
        </Cartao>
      </div>
    </>
  );
}
