// Percorre o fluxo do vendedor e do admin num navegador de verdade e salva os prints do manual.
// Também serve de teste de ponta a ponta. Uso: (com `npm run dev` rodando) npx tsx scripts/prints.ts [url]
import { mkdirSync } from "node:fs";
import { chromium, type Page } from "playwright-core";

const URL_BASE = process.argv[2] ?? "http://localhost:3000";
const PASTA = "docs/img";
const CHROME = process.env.CHROME_PATH ?? "C:/Program Files/Google/Chrome/Application/chrome.exe";
const SENHA = "Guarita@2026";

mkdirSync(PASTA, { recursive: true });

async function print(page: Page, nome: string, inteira = false) {
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${PASTA}/${nome}.png`, fullPage: inteira });
  console.log(`  📸 ${nome}`);
}

async function entrar(page: Page, email: string) {
  await page.goto(`${URL_BASE}/login`);
  await page.fill('input[name="email"]', email);
  await page.fill('input[name="senha"]', SENHA);
  await page.click('button[type="submit"]');
  await page.waitForURL(`${URL_BASE}/`);
}

async function novaNegociacao(
  page: Page,
  v: { nome: string; cel: string; uf: string; marca: string; modelo: string; ano: string; valor: string },
  foto?: string,
) {
  await page.goto(`${URL_BASE}/negociacoes/nova`);
  await page.fill('input[name="cliente_nome"]', v.nome);
  await page.fill('input[name="cliente_celular"]', v.cel);
  await page.fill('input[name="cliente_email"]', `${v.nome.split(" ")[0].toLowerCase()}@exemplo.com`);
  await page.selectOption('select[name="uf"]', v.uf);
  await page.fill('input[name="marca"]', v.marca);
  await page.fill('input[name="modelo"]', v.modelo);
  await page.fill('input[name="ano"]', v.ano);
  await page.fill('input[name="valor_fipe"]', v.valor);
  if (foto) await print(page, foto, true);
  await page.click('button[type="submit"]');
  await page.waitForURL(/\/negociacoes\/[0-9a-f-]{36}$/);
  await page.waitForSelector("text=Cotar");
  await page.waitForTimeout(1500);
}

async function main() {
  const browser = await chromium.launch({ executablePath: CHROME, headless: true });
  const desktop = await browser.newContext({ viewport: { width: 1366, height: 900 }, deviceScaleFactor: 1, locale: "pt-BR" });
  const page = await desktop.newPage();

  console.log("Login");
  await page.goto(`${URL_BASE}/login`);
  await print(page, "01-login");

  console.log("Vendedor");
  await entrar(page, "vendedor@guarita.app");
  await print(page, "02-inicio");

  // P07: Etios em GO com adicionais no Essencial
  await novaNegociacao(
    page,
    { nome: "Maria Souza", cel: "62991234567", uf: "GO", marca: "Toyota", modelo: "ETIOS XLS Sedan 1.5 Flex 16V 4p Mec.", ano: "2014", valor: "42.985,00" },
    "03-nova-negociacao",
  );
  await print(page, "04-cotador", true);

  const essencial = page.locator("article", { hasText: "Essencial" }).first();
  await essencial.getByText("Vidros em geral: 75%").click();
  await page.waitForTimeout(800);
  await essencial.getByText("Carro reserva: +15 dias").click();
  await page.waitForTimeout(800);
  await essencial.getByRole("button", { name: "Escolher este plano" }).click();
  // espera o recálculo do servidor chegar (em produção leva mais que no localhost)
  await essencial.locator("p.text-3xl", { hasText: "260,94" }).waitFor({ timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(800);
  const valor = await essencial.locator("p.text-3xl").innerText();
  console.log(`  Essencial com adicionais: ${valor.replace(/\s+/g, " ")} (esperado R$ 260,94)`);
  await print(page, "05-cotador-ajustado", true);

  await page.getByRole("button", { name: "Gerar cotação e proposta" }).click();
  await page.getByText("gravada", { exact: false }).first().waitFor({ timeout: 60000 });
  await page.waitForTimeout(1500);
  await print(page, "06-cotacao-gerada", true);

  const href = await page.getByRole("link", { name: "Abrir proposta ↗" }).getAttribute("href");
  const linkProposta = `${URL_BASE}${href}`;
  console.log(`  proposta: ${linkProposta}`);

  // P06: fora da tabela
  await novaNegociacao(page, {
    nome: "Carlos Lima",
    cel: "11977776666",
    uf: "SP",
    marca: "BMW",
    modelo: "X2 SDRIVE 20i 2.0/2.0 TB A. Flex 16V Aut",
    ano: "2021",
    valor: "167.368,00",
  });
  await page.getByText("acima do teto").waitFor({ timeout: 60000 });
  await print(page, "07-fora-da-tabela");
  await page.getByRole("button", { name: "Gravar fora da tabela" }).click();
  await page.getByText("gravada", { exact: false }).first().waitFor({ timeout: 60000 });

  await page.goto(`${URL_BASE}/negociacoes`);
  await print(page, "08-funil");
  await page.goto(`${URL_BASE}/cotacoes`);
  await print(page, "09-historico");

  console.log("Proposta pública (sem login)");
  const anon = await browser.newContext({ viewport: { width: 1200, height: 900 }, locale: "pt-BR" });
  const pAnon = await anon.newPage();
  await pAnon.goto(linkProposta);
  await pAnon.waitForSelector("text=Proposta nº");
  await print(pAnon, "10-proposta", true);

  const celular = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: "pt-BR",
  });
  const pCel = await celular.newPage();
  await pCel.goto(linkProposta);
  await pCel.waitForSelector("text=Proposta nº");
  await print(pCel, "11-proposta-celular", true);

  console.log("Admin");
  const ctxAdmin = await browser.newContext({ viewport: { width: 1366, height: 900 }, locale: "pt-BR" });
  const pAdm = await ctxAdmin.newPage();
  await entrar(pAdm, "admin@guarita.app");
  await pAdm.goto(`${URL_BASE}/config/tabelas`);
  await print(pAdm, "12-tabelas");
  await pAdm.goto(`${URL_BASE}/config/tabelas/sudeste-2026-09-30`);
  await print(pAdm, "13-tabela-faixas");
  await pAdm.goto(`${URL_BASE}/config/planos?plano=essencial`);
  await print(pAdm, "14-planos");
  await pAdm.goto(`${URL_BASE}/config/usuarios`);
  await print(pAdm, "15-usuarios");

  // vendedor no celular
  const pCelV = await celular.newPage();
  await entrar(pCelV, "vendedor@guarita.app");
  await pCelV.goto(`${URL_BASE}/negociacoes`);
  await print(pCelV, "16-funil-celular");

  await browser.close();
  console.log("Pronto.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
