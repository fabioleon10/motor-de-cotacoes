import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { criarClienteServidor } from "./supabase/server";

export interface Perfil {
  id: string;
  nome: string;
  email: string;
  papel: "admin" | "vendedor";
  base_id: string;
  whatsapp: string | null;
  ativo: boolean;
}

/** Usuário logado + perfil. Redireciona pro login se não houver. */
export const exigirPerfil = cache(async (): Promise<Perfil> => {
  const supabase = await criarClienteServidor();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: perfil } = await supabase.from("perfis").select("*").eq("id", user.id).single();
  if (!perfil || !perfil.ativo) redirect("/login?erro=sem_perfil");
  return perfil as Perfil;
});

export async function exigirAdmin(): Promise<Perfil> {
  const perfil = await exigirPerfil();
  if (perfil.papel !== "admin") redirect("/?erro=sem_permissao");
  return perfil;
}
