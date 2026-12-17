// Prepara o banco do Supabase: cria o schema, carrega o dados.json e cria os usuários de teste.
// Uso: npm run db:setup   (lê DATABASE_URL, NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY do .env.local)
// Pode rodar de novo: recarrega a configuração (não apaga negociações nem cotações).

import { config } from "dotenv";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Client } from "pg";
import { createClient } from "@supabase/supabase-js";
import { normalizar } from "../src/lib/motor/util";

config({ path: ".env.local" });

const raiz = join(__dirname, "..");
const dados = JSON.parse(readFileSync(join(raiz, "data", "dados.json"), "utf8"));

function exigir(nome: string): string {
  const v = process.env[nome];
  if (!v) throw new Error(`Falta ${nome} no .env.local`);
  return v;
}

const USUARIOS_TESTE = [
  {
    email: process.env.SEED_ADMIN_EMAIL ?? "admin@guarita.app",
    senha: process.env.SEED_ADMIN_SENHA ?? "Guarita@2026",
    nome: "Ana Administradora",
    papel: "admin",
    base_id: "ligados-internos",
    whatsapp: "11999990001",
  },
  {
    email: process.env.SEED_VENDEDOR_EMAIL ?? "vendedor@guarita.app",
    senha: process.env.SEED_VENDEDOR_SENHA ?? "Guarita@2026",
    nome: "Victor Vendedor",
    papel: "vendedor",
    base_id: "ligados-internos",
    whatsapp: "11999990002",
  },
];

async function main() {
  const db = new Client({ connectionString: exigir("DATABASE_URL"), ssl: { rejectUnauthorized: false } });
  await db.connect();

  console.log("1/3 Criando o schema…");
  await db.query(readFileSync(join(raiz, "supabase", "migrations", "001_schema.sql"), "utf8"));

  console.log("2/3 Carregando as tabelas do dados.json…");
  await db.query("begin");
  try {
    await db.query("delete from faixas; delete from listas_veiculos;");
    const up = async (sql: string, linhas: unknown[][]) => {
      for (const l of linhas) await db.query(sql, l);
    };
    await up(
      `insert into regionais (id,nome,ufs) values ($1,$2,$3)
       on conflict (id) do update set nome=excluded.nome, ufs=excluded.ufs`,
      dados.regionais.map((r: any) => [r.id, r.nome, r.ufs]),
    );
    await up(
      `insert into bases (id,nome,publico,regionais) values ($1,$2,$3,$4)
       on conflict (id) do update set nome=excluded.nome, publico=excluded.publico, regionais=excluded.regionais`,
      dados.bases.map((b: any) => [b.id, b.nome, b.publico, b.regionais]),
    );
    await up(
      `insert into categorias (id,nome,tipo_veiculo,desempate) values ($1,$2,$3,$4)
       on conflict (id) do update set nome=excluded.nome, tipo_veiculo=excluded.tipo_veiculo, desempate=excluded.desempate`,
      dados.categorias.map((c: any) => [c.id, c.nome, c.tipo_veiculo, c.desempate]),
    );
    await up(
      `insert into servicos (id,nome,tipo) values ($1,$2,$3)
       on conflict (id) do update set nome=excluded.nome, tipo=excluded.tipo`,
      dados.servicos.map((s: any) => [s.id, s.nome, s.tipo]),
    );
    await up(
      `insert into adicionais (id,nome,preco_centavos,conflita_com) values ($1,$2,$3,$4)
       on conflict (id) do update set nome=excluded.nome, preco_centavos=excluded.preco_centavos, conflita_com=excluded.conflita_com`,
      dados.adicionais.map((a: any) => [a.id, a.nome, a.preco_centavos, a.conflita_com]),
    );
    await up(
      `insert into planos (id,nome,descricao,tipo_veiculo,ordem,regionais,composicao) values ($1,$2,$3,$4,$5,$6,$7)
       on conflict (id) do update set nome=excluded.nome, descricao=excluded.descricao, tipo_veiculo=excluded.tipo_veiculo,
       ordem=excluded.ordem, regionais=excluded.regionais, composicao=excluded.composicao`,
      dados.planos.map((p: any) => [p.id, p.nome, p.descricao, p.tipo_veiculo, p.ordem, p.regionais, JSON.stringify(p.composicao)]),
    );
    await up(
      `insert into tabelas (id,regional,nome,vigente_de,vigente_ate,adesao_padrao_centavos,lista_de_veiculos,teto_centavos)
       values ($1,$2,$3,$4,$5,$6,$7,$8)
       on conflict (id) do update set regional=excluded.regional, nome=excluded.nome, vigente_de=excluded.vigente_de,
       vigente_ate=excluded.vigente_ate, adesao_padrao_centavos=excluded.adesao_padrao_centavos,
       lista_de_veiculos=excluded.lista_de_veiculos, teto_centavos=excluded.teto_centavos`,
      dados.tabelas.map((t: any) => [
        t.id, t.regional, t.nome, t.vigente_de, t.vigente_ate, t.adesao_padrao_centavos, t.lista_de_veiculos,
        JSON.stringify(t.teto_centavos ?? {}),
      ]),
    );
    let nFaixas = 0;
    for (const t of dados.tabelas) {
      for (const [i, f] of t.faixas.entries()) {
        await db.query(
          `insert into faixas (tabela_id,ordem,categoria,fipe_de_centavos,fipe_ate_centavos,adesao_centavos,participacao,cobra_rastreador,mensalidades)
           values ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
          [t.id, i, f.categoria, f.fipe_de_centavos, f.fipe_ate_centavos, f.adesao_centavos,
           JSON.stringify(f.participacao), f.cobra_rastreador, JSON.stringify(f.mensalidades)],
        );
        nFaixas++;
      }
    }
    let nMarcas = 0;
    for (const [listaId, cats] of Object.entries<any>(dados.listas_de_veiculos)) {
      for (const [cat, marcas] of Object.entries<any>(cats)) {
        for (const m of marcas) {
          await db.query(
            `insert into listas_veiculos (lista_id,categoria,marca,marca_norm,ano_minimo,familias,versoes)
             values ($1,$2,$3,$4,$5,$6,$7)`,
            [listaId, cat, m.marca, normalizar(m.marca), m.ano_minimo, m.familias, m.versoes],
          );
          nMarcas++;
        }
      }
    }
    await db.query("commit");
    console.log(`   ${dados.tabelas.length} tabelas, ${nFaixas} faixas, ${nMarcas} marcas nas listas de veículos.`);
  } catch (e) {
    await db.query("rollback");
    throw e;
  }

  console.log("3/3 Criando usuários de teste…");
  const sb = createClient(exigir("NEXT_PUBLIC_SUPABASE_URL"), exigir("SUPABASE_SERVICE_ROLE_KEY"), {
    auth: { persistSession: false },
  });
  const { data: lista } = await sb.auth.admin.listUsers({ perPage: 1000 });
  for (const u of USUARIOS_TESTE) {
    let id = lista?.users.find((x) => x.email === u.email)?.id;
    if (!id) {
      const { data, error } = await sb.auth.admin.createUser({ email: u.email, password: u.senha, email_confirm: true });
      if (error) throw error;
      id = data.user!.id;
    } else {
      await sb.auth.admin.updateUserById(id, { password: u.senha });
    }
    await db.query(
      `insert into perfis (id,nome,email,papel,base_id,whatsapp) values ($1,$2,$3,$4,$5,$6)
       on conflict (id) do update set nome=excluded.nome, papel=excluded.papel, base_id=excluded.base_id, whatsapp=excluded.whatsapp, ativo=true`,
      [id, u.nome, u.email, u.papel, u.base_id, u.whatsapp],
    );
    console.log(`   ${u.papel}: ${u.email}`);
  }

  await db.end();
  console.log("Pronto.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
