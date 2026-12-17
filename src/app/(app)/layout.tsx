import { Menu } from "@/components/Menu";
import { exigirPerfil } from "@/lib/sessao";

export default async function LayoutApp({ children }: { children: React.ReactNode }) {
  const perfil = await exigirPerfil();
  return (
    <div className="min-h-dvh lg:flex">
      <Menu nome={perfil.nome} papel={perfil.papel} />
      <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
  );
}
