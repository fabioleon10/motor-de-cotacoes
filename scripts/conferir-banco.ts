// Confere os 10 casos de conferência lendo as tabelas do BANCO (não do arquivo),
// logado como o vendedor de teste — prova que seed + RLS + motor batem ao centavo.
// Uso: npm run conferir
import { config } from "dotenv";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { createClient } from "@supabase/supabase-js";
import { carregarDados } from "../src/lib/dados";
import { cotar } from "../src/lib/motor/cotar";

config({ path: ".env.local" });

async function main() {
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false },
  });
  const { error } = await sb.auth.signInWithPassword({
    email: process.env.SEED_VENDEDOR_EMAIL ?? "vendedor@guarita.app",
    password: process.env.SEED_VENDEDOR_SENHA ?? "Guarita@2026",
  });
  if (error) throw error;

  const dados = JSON.parse(readFileSync(join(__dirname, "..", "data", "dados.json"), "utf8"));
  let falhas = 0;
  for (const caso of dados.casos_de_conferencia.casos) {
    const d = await carregarDados(sb, caso.entrada.marca);
    const r: any = cotar(d, caso.entrada);
    const e = caso.esperado;
    let obtido: any;
    if (r.status === "ok") {
      obtido = {
        status: r.status, regional: r.regional, tabela: r.tabela, categoria: r.categoria, faixa: r.faixa,
        participacao: r.participacao, cobra_rastreador: r.cobra_rastreador, adesao_final_centavos: r.adesao_final_centavos,
        planos: r.planos.map((p: any) => ({
          plano: p.plano, selecionado: p.selecionado, qtd_servicos: p.qtd_servicos, adicionais_marcados: p.adicionais_marcados,
          mensalidade_original_centavos: p.mensalidade_original_centavos, adicionais_centavos: p.adicionais_centavos,
          mensalidade_final_centavos: p.mensalidade_final_centavos, adesao_original_centavos: p.adesao_original_centavos,
          adesao_final_centavos: p.adesao_final_centavos,
        })),
        valida_ate: r.valida_ate,
      };
    } else {
      const { mensagem: _m, ...resto } = r;
      obtido = resto;
    }
    const ok = isDeepStrictEqual(obtido, e);
    if (!ok) falhas++;
    console.log(`${ok ? "✓" : "✗"} ${caso.id} ${caso.titulo}`);
    if (!ok) console.log("  esperado:", JSON.stringify(e), "\n  obtido:  ", JSON.stringify(obtido));
  }
  console.log(falhas ? `${falhas} caso(s) com diferença` : "Os 10 casos batem ao centavo, lendo do banco.");
  process.exit(falhas ? 1 : 0);
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
