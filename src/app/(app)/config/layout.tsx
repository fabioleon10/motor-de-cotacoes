import { exigirAdmin } from "@/lib/sessao";

// Toda a Configuração é só do administrador (o banco também bloqueia via RLS).
export default async function LayoutConfig({ children }: { children: React.ReactNode }) {
  await exigirAdmin();
  return children;
}
