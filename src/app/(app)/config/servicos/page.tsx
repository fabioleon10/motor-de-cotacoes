import { FormAcao } from "@/components/FormAcao";
import { Cartao, Campo, classeInput, TituloPagina } from "@/components/ui";
import { criarClienteServidor } from "@/lib/supabase/server";
import { salvarServico } from "../actions";

export const metadata = { title: "Serviços" };

const TIPOS = ["cobertura", "assistencia", "beneficio"];

export default async function Servicos() {
  const supabase = await criarClienteServidor();
  const { data: servicos } = await supabase.from("servicos").select("*").order("nome");
  const tipos = [...new Set([...TIPOS, ...(servicos ?? []).map((s) => s.tipo).filter(Boolean)])];
  return (
    <>
      <TituloPagina
        titulo="Serviços"
        sub="O catálogo do que os planos incluem. O que cada plano oferece em cada regional fica em Planos."
      />
      <Cartao className="mb-4 border-dashed">
        <h2 className="mb-3 font-bold">Novo serviço</h2>
        <FormAcao acao={salvarServico} textoBotao="Criar serviço">
          <div className="grid gap-3 sm:grid-cols-[1fr_200px]">
            <Campo rotulo="Nome">
              <input name="nome" required className={classeInput} />
            </Campo>
            <Campo rotulo="Tipo">
              <select name="tipo" className={classeInput}>
                {tipos.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </Campo>
          </div>
        </FormAcao>
      </Cartao>
      <div className="space-y-2">
        {servicos?.map((s) => (
          <Cartao key={s.id} className="!p-3">
            <FormAcao acao={salvarServico} className="flex flex-wrap items-end gap-3 [&>div]:mt-0">
              <input type="hidden" name="id" value={s.id} />
              <input name="nome" defaultValue={s.nome} required className={`${classeInput} min-w-0 flex-1 basis-72`} aria-label="Nome" />
              <select name="tipo" defaultValue={s.tipo ?? ""} className={`${classeInput} w-40`} aria-label="Tipo">
                {tipos.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </FormAcao>
          </Cartao>
        ))}
      </div>
    </>
  );
}
