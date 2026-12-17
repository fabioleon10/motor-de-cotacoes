import { Logo } from "@/components/Logo";

export default function PropostaNaoEncontrada() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
      <Logo />
      <h1 className="text-xl font-extrabold">Proposta não encontrada</h1>
      <p className="max-w-sm text-sm text-stone-600">
        Confira se o link está completo ou peça um novo ao seu consultor.
      </p>
    </main>
  );
}
