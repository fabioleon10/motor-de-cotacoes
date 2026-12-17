"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { reaisParaCentavos, UFS } from "@/lib/comercial";
import type { ComposicaoRegional, Faixa } from "@/lib/motor/tipos";
import { exigirAdmin } from "@/lib/sessao";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { criarClienteServidor } from "@/lib/supabase/server";

export type Estado = { erro: string | null; ok?: string | null };

const s = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const lista = (f: FormData, k: string) => f.getAll(k).map(String).filter(Boolean);
const slug = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");

async function db() {
  await exigirAdmin();
  return criarClienteServidor();
}

function fim(caminho: string, ok = "Salvo."): Estado {
  revalidatePath(caminho);
  return { erro: null, ok };
}

// ---------- Regionais ----------
export async function salvarRegional(_: Estado, f: FormData): Promise<Estado> {
  const supabase = await db();
  const id = s(f, "id") || slug(s(f, "nome"));
  const nome = s(f, "nome");
  const ufs = lista(f, "ufs").filter((u) => UFS.includes(u));
  if (!nome || !id) return { erro: "Informe o nome." };
  // R1: cada estado pertence a uma regional só
  const { data: outras } = await supabase.from("regionais").select("id, nome, ufs").neq("id", id);
  for (const o of outras ?? []) {
    const repetidos = ufs.filter((u) => o.ufs.includes(u));
    if (repetidos.length) return { erro: `${repetidos.join(", ")} já pertence(m) à regional ${o.nome}.` };
  }
  const { error } = await supabase.from("regionais").upsert({ id, nome, ufs });
  if (error) return { erro: error.message };
  return fim("/config/regionais");
}

// ---------- Bases ----------
export async function salvarBase(_: Estado, f: FormData): Promise<Estado> {
  const supabase = await db();
  const id = s(f, "id") || slug(s(f, "nome")).replace(/_/g, "-");
  const nome = s(f, "nome");
  if (!nome || !id) return { erro: "Informe o nome." };
  const { error } = await supabase
    .from("bases")
    .upsert({ id, nome, publico: s(f, "publico") || null, regionais: lista(f, "regionais") });
  if (error) return { erro: error.message };
  return fim("/config/bases");
}

// ---------- Serviços ----------
export async function salvarServico(_: Estado, f: FormData): Promise<Estado> {
  const supabase = await db();
  const id = s(f, "id") || slug(s(f, "nome"));
  const nome = s(f, "nome");
  if (!nome || !id) return { erro: "Informe o nome." };
  const { error } = await supabase.from("servicos").upsert({ id, nome, tipo: s(f, "tipo") || null });
  if (error) return { erro: error.message };
  return fim("/config/servicos");
}

// ---------- Adicionais ----------
export async function salvarAdicional(_: Estado, f: FormData): Promise<Estado> {
  const supabase = await db();
  const id = s(f, "id") || slug(s(f, "nome"));
  const nome = s(f, "nome");
  const preco = reaisParaCentavos(s(f, "preco") || "0");
  if (!nome || !id) return { erro: "Informe o nome." };
  if (preco == null) return { erro: "Preço inválido." };
  const conflita = lista(f, "conflita_com").filter((c) => c !== id);
  const { error } = await supabase.from("adicionais").upsert({ id, nome, preco_centavos: preco, conflita_com: conflita });
  if (error) return { erro: error.message };
  // conflito é recíproco
  const { data: todos } = await supabase.from("adicionais").select("id, conflita_com");
  for (const a of todos ?? []) {
    if (a.id === id) continue;
    const deve = conflita.includes(a.id);
    const tem = a.conflita_com.includes(id);
    if (deve !== tem) {
      const novo = deve ? [...a.conflita_com, id] : a.conflita_com.filter((x: string) => x !== id);
      await supabase.from("adicionais").update({ conflita_com: novo }).eq("id", a.id);
    }
  }
  return fim("/config/adicionais");
}

// ---------- Planos ----------
export async function salvarPlano(_: Estado, f: FormData): Promise<Estado> {
  const supabase = await db();
  const id = s(f, "id") || slug(s(f, "nome"));
  const nome = s(f, "nome");
  if (!nome || !id) return { erro: "Informe o nome." };
  let composicao: Record<string, ComposicaoRegional>;
  try {
    composicao = JSON.parse(s(f, "composicao") || "{}");
  } catch {
    return { erro: "Composição inválida." };
  }
  for (const c of Object.values(composicao))
    for (const a of c.adicionais)
      if (!Number.isInteger(a.preco_centavos) || a.preco_centavos < 0) return { erro: "Preço de adicional inválido." };
  const { error } = await supabase.from("planos").upsert({
    id,
    nome,
    descricao: s(f, "descricao"),
    tipo_veiculo: s(f, "tipo_veiculo") || "carro",
    ordem: Number(s(f, "ordem")) || 0,
    regionais: lista(f, "regionais"),
    composicao,
  });
  if (error) return { erro: error.message };
  revalidatePath("/config/planos");
  if (!s(f, "id")) redirect(`/config/planos?plano=${id}`);
  return { erro: null, ok: "Plano salvo." };
}

// ---------- Tabelas de preços ----------
export async function salvarTabela(_: Estado, f: FormData): Promise<Estado> {
  const supabase = await db();
  const id = s(f, "id");
  const vigente_de = s(f, "vigente_de");
  const vigente_ate = s(f, "vigente_ate") || null;
  const adesao = reaisParaCentavos(s(f, "adesao_padrao"));
  if (!vigente_de) return { erro: "Informe o início da vigência." };
  if (vigente_ate && vigente_ate < vigente_de) return { erro: "O fim da vigência é antes do início." };
  if (adesao == null) return { erro: "Adesão padrão inválida." };

  let faixas: Faixa[];
  try {
    faixas = JSON.parse(s(f, "faixas"));
  } catch {
    return { erro: "Faixas inválidas." };
  }
  for (const [i, fx] of faixas.entries()) {
    const n = i + 1;
    if (!Number.isInteger(fx.fipe_de_centavos) || !Number.isInteger(fx.fipe_ate_centavos) || fx.fipe_ate_centavos < fx.fipe_de_centavos)
      return { erro: `Faixa ${n}: valores FIPE inválidos.` };
    if (fx.participacao.tipo === "fixa" && !(fx.participacao.centavos >= 0)) return { erro: `Faixa ${n}: participação inválida.` };
    if (fx.participacao.tipo === "percentual" && !(fx.participacao.bps >= 0)) return { erro: `Faixa ${n}: percentual inválido.` };
    for (const v of Object.values(fx.mensalidades))
      if (v != null && (!Number.isInteger(v) || v < 0)) return { erro: `Faixa ${n}: mensalidade inválida.` };
  }
  // faixas da mesma categoria não podem se sobrepor
  const porCat = new Map<string, Faixa[]>();
  faixas.forEach((fx) => porCat.set(fx.categoria, [...(porCat.get(fx.categoria) ?? []), fx]));
  for (const [cat, fxs] of porCat) {
    const ord = [...fxs].sort((a, b) => a.fipe_de_centavos - b.fipe_de_centavos);
    for (let i = 1; i < ord.length; i++)
      if (ord[i].fipe_de_centavos <= ord[i - 1].fipe_ate_centavos) return { erro: `Faixas de ${cat} se sobrepõem.` };
  }

  const teto: Record<string, number> = {};
  for (const [cat, fxs] of porCat) teto[cat] = Math.max(...fxs.map((x) => x.fipe_ate_centavos));

  const { error } = await supabase
    .from("tabelas")
    .update({ nome: s(f, "nome"), vigente_de, vigente_ate, adesao_padrao_centavos: adesao, teto_centavos: teto })
    .eq("id", id);
  if (error) return { erro: error.message };

  const del = await supabase.from("faixas").delete().eq("tabela_id", id);
  if (del.error) return { erro: del.error.message };
  const ins = await supabase.from("faixas").insert(
    faixas.map((fx, i) => ({
      tabela_id: id,
      ordem: i,
      categoria: fx.categoria,
      fipe_de_centavos: fx.fipe_de_centavos,
      fipe_ate_centavos: fx.fipe_ate_centavos,
      adesao_centavos: fx.adesao_centavos,
      participacao: fx.participacao,
      cobra_rastreador: fx.cobra_rastreador,
      mensalidades: fx.mensalidades,
    })),
  );
  if (ins.error) return { erro: ins.error.message };
  revalidatePath("/config/tabelas");
  return fim(`/config/tabelas/${id}`, "Tabela salva. As próximas cotações já usam esses valores.");
}

/** Cria uma nova versão da tabela (mesmas faixas), com nova vigência. Encerra a anterior na véspera. */
export async function novaVersaoTabela(_: Estado, f: FormData): Promise<Estado> {
  const supabase = await db();
  const origemId = s(f, "origem");
  const inicio = s(f, "vigente_de");
  if (!inicio) return { erro: "Informe a data de início da nova tabela." };
  const { data: origem } = await supabase.from("tabelas").select("*").eq("id", origemId).single();
  if (!origem) return { erro: "Tabela de origem não encontrada." };
  if (inicio <= origem.vigente_de) return { erro: "A nova tabela precisa começar depois do início da atual." };
  const novoId = `${origem.regional}-${inicio}`;
  const [a, m, d] = inicio.split("-").map(Number);
  const vespera = new Date(Date.UTC(a, m - 1, d - 1)).toISOString().slice(0, 10);

  const { error } = await supabase.from("tabelas").insert({
    id: novoId,
    regional: origem.regional,
    nome: `${origem.nome.replace(/\s*\(.*\)$/, "")} (${inicio.split("-").reverse().slice(0, 2).join("/")})`,
    vigente_de: inicio,
    vigente_ate: origem.vigente_ate && origem.vigente_ate >= inicio ? origem.vigente_ate : null,
    adesao_padrao_centavos: origem.adesao_padrao_centavos,
    lista_de_veiculos: origem.lista_de_veiculos,
    teto_centavos: origem.teto_centavos,
  });
  if (error) return { erro: error.code === "23505" ? "Já existe uma tabela dessa regional com essa data." : error.message };
  const { data: faixas } = await supabase.from("faixas").select("*").eq("tabela_id", origemId).order("ordem");
  await supabase.from("faixas").insert(
    (faixas ?? []).map(({ id: _id, tabela_id: _t, ...resto }) => ({ ...resto, tabela_id: novoId })),
  );
  if (!origem.vigente_ate || origem.vigente_ate >= inicio)
    await supabase.from("tabelas").update({ vigente_ate: vespera }).eq("id", origemId);
  revalidatePath("/config/tabelas");
  redirect(`/config/tabelas/${novoId}`);
}

// ---------- Usuários ----------
export async function criarUsuario(_: Estado, f: FormData): Promise<Estado> {
  await exigirAdmin();
  const email = s(f, "email").toLowerCase();
  const senha = s(f, "senha");
  const nome = s(f, "nome");
  const papel = s(f, "papel") === "admin" ? "admin" : "vendedor";
  if (!nome || !email) return { erro: "Informe nome e e-mail." };
  if (senha.length < 8) return { erro: "A senha precisa ter pelo menos 8 caracteres." };
  const admin = criarClienteAdmin();
  const { data, error } = await admin.auth.admin.createUser({ email, password: senha, email_confirm: true });
  if (error || !data.user) return { erro: error?.message ?? "Erro ao criar usuário" };
  const { error: e2 } = await admin.from("perfis").insert({
    id: data.user.id,
    nome,
    email,
    papel,
    base_id: s(f, "base_id"),
    whatsapp: s(f, "whatsapp").replace(/\D/g, "") || null,
  });
  if (e2) {
    await admin.auth.admin.deleteUser(data.user.id);
    return { erro: e2.message };
  }
  return fim("/config/usuarios", `Usuário ${email} criado.`);
}

export async function atualizarUsuario(_: Estado, f: FormData): Promise<Estado> {
  const eu = await exigirAdmin();
  const id = s(f, "id");
  const papel = s(f, "papel") === "admin" ? "admin" : "vendedor";
  const ativo = s(f, "ativo") === "on";
  if (id === eu.id && (papel !== "admin" || !ativo)) return { erro: "Você não pode tirar o seu próprio acesso de administrador." };
  const supabase = await criarClienteServidor();
  const { error } = await supabase
    .from("perfis")
    .update({ nome: s(f, "nome"), papel, base_id: s(f, "base_id"), whatsapp: s(f, "whatsapp").replace(/\D/g, "") || null, ativo })
    .eq("id", id);
  if (error) return { erro: error.message };
  const senha = s(f, "senha");
  if (senha) {
    if (senha.length < 8) return { erro: "A nova senha precisa ter pelo menos 8 caracteres." };
    const { error: e2 } = await criarClienteAdmin().auth.admin.updateUserById(id, { password: senha });
    if (e2) return { erro: e2.message };
  }
  return fim("/config/usuarios");
}
