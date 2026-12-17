"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ETAPAS, hojeISO, nomeEtapa, reaisParaCentavos } from "@/lib/comercial";
import { carregarDados } from "@/lib/dados";
import { cotar } from "@/lib/motor/cotar";
import type { EntradaCotacao, ResultadoCotacao, TipoVeiculo } from "@/lib/motor/tipos";
import { exigirPerfil } from "@/lib/sessao";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { criarClienteServidor } from "@/lib/supabase/server";

export type EstadoForm = { erro: string | null; campos?: Record<string, string> };

function lerNegociacao(form: FormData) {
  const s = (k: string) => String(form.get(k) ?? "").trim();
  const campos = Object.fromEntries([...form.entries()].map(([k, v]) => [k, String(v)]));
  const fipe = reaisParaCentavos(s("valor_fipe"));
  const ano = s("ano") ? Number(s("ano")) : null;
  const erros: string[] = [];
  if (!s("cliente_nome")) erros.push("nome do cliente");
  const cel = s("cliente_celular").replace(/\D/g, "");
  if (cel.length < 10 || cel.length > 11) erros.push("celular com DDD");
  if (s("cliente_email") && !/^\S+@\S+\.\S+$/.test(s("cliente_email"))) erros.push("e-mail válido");
  if (!["carro", "moto", "caminhao"].includes(s("tipo"))) erros.push("tipo do veículo");
  if (!s("marca")) erros.push("marca");
  if (!s("modelo")) erros.push("modelo");
  if (ano != null && (!Number.isInteger(ano) || ano < 1950 || ano > 2100)) erros.push("ano válido");
  if (fipe == null) erros.push("valor FIPE");
  return {
    erros,
    campos,
    dados: {
      cliente_nome: s("cliente_nome"),
      cliente_celular: cel,
      cliente_email: s("cliente_email") || null,
      veiculo_placa: s("placa").toUpperCase().replace(/[^A-Z0-9]/g, "") || null,
      veiculo_tipo: s("tipo") as TipoVeiculo,
      veiculo_marca: s("marca"),
      veiculo_modelo: s("modelo"),
      veiculo_ano: ano,
      veiculo_fipe_centavos: fipe ?? 0,
      veiculo_fipe_codigo: s("fipe_codigo") || null,
      uf: s("uf").toUpperCase() || null, // R2: opcional se a base atende uma regional só
    },
  };
}

async function registrarEvento(negociacaoId: string, descricao: string) {
  const perfil = await exigirPerfil();
  const supabase = await criarClienteServidor();
  await supabase.from("negociacao_eventos").insert({
    negociacao_id: negociacaoId,
    autor_id: perfil.id,
    autor_nome: perfil.nome,
    descricao,
  });
}

export async function criarNegociacao(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const perfil = await exigirPerfil();
  const { erros, campos, dados } = lerNegociacao(form);
  if (erros.length) return { erro: `Preencha: ${erros.join(", ")}.`, campos };

  const supabase = await criarClienteServidor();
  const { data, error } = await supabase
    .from("negociacoes")
    .insert({ ...dados, vendedor_id: perfil.id, etapa: "novo_lead" })
    .select("id")
    .single();
  if (error || !data) return { erro: `Não foi possível salvar: ${error?.message}`, campos };
  await registrarEvento(data.id, "Negociação criada");
  redirect(`/negociacoes/${data.id}`);
}

export async function editarNegociacao(id: string, _: EstadoForm, form: FormData): Promise<EstadoForm> {
  await exigirPerfil();
  const { erros, campos, dados } = lerNegociacao(form);
  if (erros.length) return { erro: `Preencha: ${erros.join(", ")}.`, campos };
  const supabase = await criarClienteServidor();
  const { error } = await supabase.from("negociacoes").update(dados).eq("id", id);
  if (error) return { erro: `Não foi possível salvar: ${error.message}`, campos };
  await registrarEvento(id, "Dados do cliente/veículo atualizados");
  redirect(`/negociacoes/${id}`);
}

export async function moverEtapa(id: string, etapa: string, motivoPerda?: string) {
  await exigirPerfil();
  if (!ETAPAS.some((e) => e.id === etapa)) return { erro: "Etapa inválida" };
  if (etapa === "perdida" && !motivoPerda) return { erro: "Informe o motivo da perda" };
  const supabase = await criarClienteServidor();
  const { error } = await supabase
    .from("negociacoes")
    .update({ etapa, motivo_perda: etapa === "perdida" ? motivoPerda : null })
    .eq("id", id);
  if (error) return { erro: error.message };
  await registrarEvento(id, `Movida para ${nomeEtapa(etapa)}${etapa === "perdida" ? ` (${motivoPerda})` : ""}`);
  revalidatePath("/negociacoes");
  revalidatePath(`/negociacoes/${id}`);
  revalidatePath("/");
  return { erro: null };
}

/** Parâmetros que o vendedor ajusta no cotador. */
export interface Ajustes {
  /** Data da cotação (AAAA-MM-DD). Padrão: hoje. Permite conferir uma tabela antiga (ex.: caso P08). */
  data?: string | null;
  plano: string | null;
  adicionais: Record<string, string[]>;
  adesoes: Record<string, number>;
  cupom_pct: number | null;
}

async function montarEntrada(negociacaoId: string, ajustes: Ajustes) {
  const perfil = await exigirPerfil();
  const supabase = await criarClienteServidor();
  const { data: neg, error } = await supabase.from("negociacoes").select("*").eq("id", negociacaoId).single();
  if (error || !neg) throw new Error("Negociação não encontrada");
  const entrada: EntradaCotacao = {
    data: ajustes.data && /^\d{4}-\d{2}-\d{2}$/.test(ajustes.data) ? ajustes.data : hojeISO(),
    base: perfil.base_id,
    uf: neg.uf,
    tipo: neg.veiculo_tipo,
    marca: neg.veiculo_marca,
    modelo: neg.veiculo_modelo,
    ano_modelo: neg.veiculo_ano,
    valor_fipe_centavos: Number(neg.veiculo_fipe_centavos),
    plano: ajustes.plano || null,
    adicionais: ajustes.adicionais,
    adesoes: ajustes.adesoes,
    cupom_pct: ajustes.cupom_pct || null,
  };
  return { perfil, supabase, neg, entrada };
}

/** Recalcula a cotação (sem gravar) — usado enquanto o vendedor ajusta. */
export async function simular(negociacaoId: string, ajustes: Ajustes): Promise<ResultadoCotacao> {
  const { supabase, entrada } = await montarEntrada(negociacaoId, ajustes);
  const dados = await carregarDados(supabase, entrada.marca);
  return cotar(dados, entrada);
}

/** Gera a cotação: recalcula no servidor e grava o retrato imutável (R26). */
export async function gerarCotacao(
  negociacaoId: string,
  ajustes: Ajustes,
): Promise<{ erro: string } | { id: string; token: string; numero: number }> {
  const { perfil, supabase, neg, entrada } = await montarEntrada(negociacaoId, ajustes);
  const dados = await carregarDados(supabase, entrada.marca);
  const resultado = cotar(dados, entrada);
  if (resultado.status === "erro") return { erro: resultado.mensagem };

  const regional = dados.regionais.find((r) => r.id === resultado.regional);
  const tabela = dados.tabelas.find((t) => t.id === resultado.tabela);
  const base = dados.bases.find((b) => b.id === entrada.base);

  // Insert com a chave de serviço: o navegador nunca grava valores de cotação.
  const admin = criarClienteAdmin();
  const { data, error } = await admin
    .from("cotacoes")
    .insert({
      negociacao_id: negociacaoId,
      criado_por: perfil.id,
      status: resultado.status,
      regional: resultado.regional,
      tabela: resultado.tabela,
      categoria: resultado.categoria,
      plano_escolhido: resultado.status === "ok" ? resultado.plano_escolhido : null,
      valida_ate: resultado.status === "ok" ? resultado.valida_ate : null,
      entrada,
      resultado,
      cliente: { nome: neg.cliente_nome, celular: neg.cliente_celular, email: neg.cliente_email },
      veiculo: {
        placa: neg.veiculo_placa,
        tipo: neg.veiculo_tipo,
        marca: neg.veiculo_marca,
        modelo: neg.veiculo_modelo,
        ano: neg.veiculo_ano,
        valor_fipe_centavos: Number(neg.veiculo_fipe_centavos),
        uf: neg.uf,
      },
      vendedor: { nome: perfil.nome, whatsapp: perfil.whatsapp, email: perfil.email },
      base_nome: base?.nome ?? null,
      regional_nome: regional?.nome ?? null,
      tabela_nome: tabela?.nome ?? null,
    })
    .select("id, token, numero")
    .single();
  if (error || !data) return { erro: `Não foi possível gravar a cotação: ${error?.message}` };

  const numero = String(data.numero).padStart(6, "0");
  await registrarEvento(
    negociacaoId,
    resultado.status === "ok" ? `Cotação nº ${numero} gerada` : `Cotação nº ${numero} gravada fora da tabela (${resultado.mensagem})`,
  );
  if (neg.etapa === "novo_lead") {
    await supabase.from("negociacoes").update({ etapa: "cotacao" }).eq("id", negociacaoId);
    await registrarEvento(negociacaoId, "Movida para Cotação");
  }
  revalidatePath(`/negociacoes/${negociacaoId}`);
  revalidatePath("/negociacoes");
  revalidatePath("/cotacoes");
  return { id: data.id, token: data.token, numero: data.numero };
}

/** Registra o envio da proposta e avança pra "Em negociação". */
export async function registrarEnvio(negociacaoId: string, numero: number) {
  await exigirPerfil();
  const supabase = await criarClienteServidor();
  const { data: neg } = await supabase.from("negociacoes").select("etapa").eq("id", negociacaoId).single();
  await registrarEvento(negociacaoId, `Proposta nº ${String(numero).padStart(6, "0")} enviada pelo WhatsApp`);
  if (neg && (neg.etapa === "novo_lead" || neg.etapa === "cotacao")) {
    await supabase.from("negociacoes").update({ etapa: "em_negociacao" }).eq("id", negociacaoId);
    await registrarEvento(negociacaoId, "Movida para Em negociação");
  }
  revalidatePath(`/negociacoes/${negociacaoId}`);
  revalidatePath("/negociacoes");
}
