import { Logo } from "@/components/Logo";
import { FormLogin } from "./FormLogin";

export const metadata = { title: "Entrar" };

export default async function PaginaLogin({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const { erro } = await searchParams;
  return (
    <main className="grid min-h-dvh lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-marca-800 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <Logo claro />
        <div>
          <p className="text-4xl font-extrabold leading-tight tracking-tight">
            Do cliente à proposta
            <br />
            <span className="text-ambar-400">em poucos minutos.</span>
          </p>
          <p className="mt-4 max-w-md text-marca-100">
            Cadastre o cliente e o veículo, compare os planos com o preço certo da tabela vigente e envie uma
            proposta pelo WhatsApp.
          </p>
        </div>
        <p className="text-xs text-marca-300">Guarita Proteção Veicular · motor de cotações</p>
        <div className="pointer-events-none absolute -right-32 -bottom-32 h-96 w-96 rounded-full border-[40px] border-marca-700" />
      </div>
      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden">
            <Logo />
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight">Entrar</h1>
          <p className="mt-1 mb-6 text-sm text-stone-600">Use o e-mail e a senha que o administrador cadastrou.</p>
          <FormLogin erroInicial={erro === "sem_perfil" ? "Usuário sem acesso ativo. Fale com o administrador." : null} />
        </div>
      </div>
    </main>
  );
}
