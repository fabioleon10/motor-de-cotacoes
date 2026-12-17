import { FormAcao } from "@/components/FormAcao";
import { Cartao, Campo, classeInput, Selo, TituloPagina } from "@/components/ui";
import { formatarCelular } from "@/lib/comercial";
import { criarClienteServidor } from "@/lib/supabase/server";
import { atualizarUsuario, criarUsuario } from "../actions";

export const metadata = { title: "Usuários" };

export default async function Usuarios() {
  const supabase = await criarClienteServidor();
  const [{ data: perfis }, { data: bases }] = await Promise.all([
    supabase.from("perfis").select("*").order("nome"),
    supabase.from("bases").select("id, nome").order("nome"),
  ]);

  const SelectBase = ({ valor }: { valor?: string }) => (
    <select name="base_id" defaultValue={valor ?? bases?.[0]?.id} className={classeInput}>
      {bases?.map((b) => (
        <option key={b.id} value={b.id}>
          {b.nome}
        </option>
      ))}
    </select>
  );

  return (
    <>
      <TituloPagina
        titulo="Usuários"
        sub="Vendedor cota e acompanha as próprias negociações. Administrador vê tudo e mexe na Configuração."
      />
      <Cartao className="mb-5 border-dashed">
        <h2 className="mb-3 font-bold">Novo usuário</h2>
        <FormAcao acao={criarUsuario} textoBotao="Criar usuário">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Campo rotulo="Nome">
              <input name="nome" required className={classeInput} />
            </Campo>
            <Campo rotulo="E-mail (login)">
              <input name="email" type="email" required className={classeInput} />
            </Campo>
            <Campo rotulo="Senha inicial" dica="Mínimo 8 caracteres">
              <input name="senha" type="text" required minLength={8} className={classeInput} />
            </Campo>
            <Campo rotulo="Perfil">
              <select name="papel" className={classeInput}>
                <option value="vendedor">Vendedor</option>
                <option value="admin">Administrador</option>
              </select>
            </Campo>
            <Campo rotulo="Base">
              <SelectBase />
            </Campo>
            <Campo rotulo="WhatsApp" dica="Aparece na proposta">
              <input name="whatsapp" inputMode="tel" className={classeInput} />
            </Campo>
          </div>
        </FormAcao>
      </Cartao>

      <div className="space-y-3">
        {perfis?.map((p) => (
          <Cartao key={p.id}>
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <p className="font-bold">{p.email}</p>
              <Selo cor={p.papel === "admin" ? "marca" : "cinza"}>{p.papel === "admin" ? "Administrador" : "Vendedor"}</Selo>
              {!p.ativo && <Selo cor="vermelho">Inativo</Selo>}
              {p.whatsapp && <span className="text-xs text-stone-500">{formatarCelular(p.whatsapp)}</span>}
            </div>
            <FormAcao acao={atualizarUsuario}>
              <input type="hidden" name="id" value={p.id} />
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <Campo rotulo="Nome">
                  <input name="nome" defaultValue={p.nome} required className={classeInput} />
                </Campo>
                <Campo rotulo="Perfil">
                  <select name="papel" defaultValue={p.papel} className={classeInput}>
                    <option value="vendedor">Vendedor</option>
                    <option value="admin">Administrador</option>
                  </select>
                </Campo>
                <Campo rotulo="Base">
                  <SelectBase valor={p.base_id} />
                </Campo>
                <Campo rotulo="WhatsApp">
                  <input name="whatsapp" defaultValue={p.whatsapp ?? ""} className={classeInput} />
                </Campo>
                <Campo rotulo="Nova senha" dica="Deixe vazio pra manter">
                  <input name="senha" type="text" className={classeInput} />
                </Campo>
              </div>
              <label className="mt-3 flex items-center gap-2 text-sm">
                <input type="checkbox" name="ativo" defaultChecked={p.ativo} className="accent-marca-600" />
                Acesso ativo
              </label>
            </FormAcao>
          </Cartao>
        ))}
      </div>
    </>
  );
}
