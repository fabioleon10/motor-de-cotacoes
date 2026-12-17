-- Motor de cotações — schema
-- Dinheiro sempre em centavos (inteiro). Datas AAAA-MM-DD.

-- ============ Configuração (editável pelo administrador) ============

create table if not exists regionais (
  id text primary key,
  nome text not null,
  ufs text[] not null default '{}'
);

create table if not exists bases (
  id text primary key,
  nome text not null,
  publico text,
  regionais text[] not null default '{}'
);

create table if not exists categorias (
  id text primary key,
  nome text not null,
  tipo_veiculo text not null check (tipo_veiculo in ('carro','moto','caminhao')),
  desempate int not null default 1
);

create table if not exists servicos (
  id text primary key,
  nome text not null,
  tipo text
);

create table if not exists adicionais (
  id text primary key,
  nome text not null,
  preco_centavos int not null default 0 check (preco_centavos >= 0),
  conflita_com text[] not null default '{}'
);

create table if not exists planos (
  id text primary key,
  nome text not null,
  descricao text not null default '',
  tipo_veiculo text not null check (tipo_veiculo in ('carro','moto','caminhao')),
  ordem int not null default 0,
  regionais text[] not null default '{}',
  -- { [regional]: { servicos: [{servico, detalhe?}], adicionais: [{adicional, preco_centavos}] } }
  composicao jsonb not null default '{}'
);

create table if not exists tabelas (
  id text primary key,
  regional text not null references regionais(id),
  nome text not null,
  vigente_de date not null,
  vigente_ate date,
  adesao_padrao_centavos int not null check (adesao_padrao_centavos >= 0),
  lista_de_veiculos text not null,
  teto_centavos jsonb not null default '{}',
  check (vigente_ate is null or vigente_ate >= vigente_de)
);

create table if not exists faixas (
  id bigint generated always as identity primary key,
  tabela_id text not null references tabelas(id) on delete cascade,
  ordem int not null default 0,
  categoria text not null,
  fipe_de_centavos bigint not null check (fipe_de_centavos >= 0),
  fipe_ate_centavos bigint not null,
  adesao_centavos int check (adesao_centavos is null or adesao_centavos >= 0),
  participacao jsonb not null, -- {tipo:'fixa', centavos} | {tipo:'percentual', bps}
  cobra_rastreador boolean not null default false,
  mensalidades jsonb not null default '{}', -- {plano_id: centavos}
  check (fipe_ate_centavos >= fipe_de_centavos)
);
create index if not exists faixas_tabela_idx on faixas(tabela_id);

-- Listas de veículos: só importadas (sem tela de edição).
create table if not exists listas_veiculos (
  id bigint generated always as identity primary key,
  lista_id text not null,
  categoria text not null,
  marca text not null,
  marca_norm text not null,
  ano_minimo int,
  familias text[] not null default '{}',
  versoes text[] not null default '{}'
);
create index if not exists listas_veiculos_busca_idx on listas_veiculos(lista_id, marca_norm);

-- Quais categorias têm lista em cada lista_id (R5: tipo sem lista vai direto pra categoria).
create or replace function categorias_com_lista() returns table (lista_id text, categoria text)
language sql stable as $$
  select distinct lista_id, categoria from listas_veiculos;
$$;

-- ============ Usuários ============

create table if not exists perfis (
  id uuid primary key references auth.users(id) on delete cascade,
  nome text not null,
  email text not null,
  papel text not null default 'vendedor' check (papel in ('admin','vendedor')),
  base_id text not null references bases(id),
  whatsapp text,
  ativo boolean not null default true,
  created_at timestamptz not null default now()
);

create or replace function is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from perfis where id = auth.uid() and papel = 'admin' and ativo);
$$;

create or replace function is_ativo() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from perfis where id = auth.uid() and ativo);
$$;

-- ============ Comercial ============

create table if not exists negociacoes (
  id uuid primary key default gen_random_uuid(),
  numero bigint generated always as identity (start with 1001),
  vendedor_id uuid not null references perfis(id),
  etapa text not null default 'novo_lead'
    check (etapa in ('novo_lead','cotacao','em_negociacao','venda','perdida')),
  cliente_nome text not null,
  cliente_celular text not null,
  cliente_email text,
  veiculo_placa text,
  veiculo_tipo text not null check (veiculo_tipo in ('carro','moto','caminhao')),
  veiculo_marca text not null,
  veiculo_modelo text not null,
  veiculo_ano int,
  veiculo_fipe_centavos bigint not null check (veiculo_fipe_centavos >= 0),
  veiculo_fipe_codigo text,
  uf text,
  motivo_perda text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists negociacoes_vendedor_idx on negociacoes(vendedor_id);

create table if not exists negociacao_eventos (
  id bigint generated always as identity primary key,
  negociacao_id uuid not null references negociacoes(id) on delete cascade,
  autor_id uuid references perfis(id),
  autor_nome text,
  descricao text not null,
  created_at timestamptz not null default now()
);
create index if not exists eventos_negociacao_idx on negociacao_eventos(negociacao_id);

-- Cotação gerada = retrato imutável (R26).
create table if not exists cotacoes (
  id uuid primary key default gen_random_uuid(),
  numero bigint generated always as identity (start with 123),
  negociacao_id uuid not null references negociacoes(id),
  criado_por uuid not null references perfis(id),
  criado_em timestamptz not null default now(),
  token text not null unique default replace(gen_random_uuid()::text, '-', ''),
  status text not null check (status in ('ok','fora_da_tabela')),
  regional text,
  tabela text,
  categoria text,
  plano_escolhido text,
  valida_ate date,
  entrada jsonb not null,
  resultado jsonb not null,
  -- cópias congeladas pra proposta
  cliente jsonb not null,
  veiculo jsonb not null,
  vendedor jsonb not null,
  base_nome text,
  regional_nome text,
  tabela_nome text
);
create index if not exists cotacoes_negociacao_idx on cotacoes(negociacao_id);

create or replace function bloquear_alteracao_cotacao() returns trigger
language plpgsql as $$
begin
  raise exception 'Cotação gerada é um retrato: não pode ser alterada nem apagada. Gere uma nova.';
end $$;

drop trigger if exists cotacoes_imutavel on cotacoes;
create trigger cotacoes_imutavel before update or delete on cotacoes
  for each row execute function bloquear_alteracao_cotacao();

create or replace function tocar_updated_at() returns trigger
language plpgsql as $$ begin new.updated_at = now(); return new; end $$;

drop trigger if exists negociacoes_updated on negociacoes;
create trigger negociacoes_updated before update on negociacoes
  for each row execute function tocar_updated_at();

-- Proposta pública (sem login): só pelo token, só os campos da proposta.
create or replace function proposta_publica(p_token text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'numero', c.numero,
    'criado_em', c.criado_em,
    'status', c.status,
    'valida_ate', c.valida_ate,
    'plano_escolhido', c.plano_escolhido,
    'resultado', c.resultado,
    'cliente', jsonb_build_object('nome', c.cliente->>'nome'),
    'veiculo', c.veiculo,
    'vendedor', c.vendedor,
    'regional_nome', c.regional_nome
  )
  from cotacoes c where c.token = p_token;
$$;

-- ============ Segurança (RLS) ============

alter table regionais enable row level security;
alter table bases enable row level security;
alter table categorias enable row level security;
alter table servicos enable row level security;
alter table adicionais enable row level security;
alter table planos enable row level security;
alter table tabelas enable row level security;
alter table faixas enable row level security;
alter table listas_veiculos enable row level security;
alter table perfis enable row level security;
alter table negociacoes enable row level security;
alter table negociacao_eventos enable row level security;
alter table cotacoes enable row level security;

do $$
declare t text;
begin
  foreach t in array array['regionais','bases','categorias','servicos','adicionais','planos','tabelas','faixas','listas_veiculos']
  loop
    execute format('drop policy if exists "%1$s_ler" on %1$I', t);
    execute format('create policy "%1$s_ler" on %1$I for select to authenticated using (is_ativo())', t);
    execute format('drop policy if exists "%1$s_admin" on %1$I', t);
    execute format('create policy "%1$s_admin" on %1$I for all to authenticated using (is_admin()) with check (is_admin())', t);
  end loop;
end $$;

drop policy if exists perfis_ler on perfis;
create policy perfis_ler on perfis for select to authenticated using (id = auth.uid() or is_admin());
drop policy if exists perfis_admin on perfis;
create policy perfis_admin on perfis for update to authenticated using (is_admin()) with check (is_admin());

drop policy if exists negociacoes_ler on negociacoes;
create policy negociacoes_ler on negociacoes for select to authenticated
  using (is_ativo() and (vendedor_id = auth.uid() or is_admin()));
drop policy if exists negociacoes_criar on negociacoes;
create policy negociacoes_criar on negociacoes for insert to authenticated
  with check (is_ativo() and vendedor_id = auth.uid());
drop policy if exists negociacoes_editar on negociacoes;
create policy negociacoes_editar on negociacoes for update to authenticated
  using (is_ativo() and (vendedor_id = auth.uid() or is_admin()))
  with check (vendedor_id = auth.uid() or is_admin());

drop policy if exists eventos_ler on negociacao_eventos;
create policy eventos_ler on negociacao_eventos for select to authenticated
  using (exists (select 1 from negociacoes n where n.id = negociacao_id and (n.vendedor_id = auth.uid() or is_admin())));
drop policy if exists eventos_criar on negociacao_eventos;
create policy eventos_criar on negociacao_eventos for insert to authenticated
  with check (autor_id = auth.uid() and exists (select 1 from negociacoes n where n.id = negociacao_id and (n.vendedor_id = auth.uid() or is_admin())));

-- Cotações: leitura pelo dono/admin. Inserção só pelo servidor (service role),
-- que recalcula com o motor — o navegador nunca escreve valores.
drop policy if exists cotacoes_ler on cotacoes;
create policy cotacoes_ler on cotacoes for select to authenticated
  using (criado_por = auth.uid() or is_admin());

grant usage on schema public to anon, authenticated, service_role;
-- service_role (só no servidor): grava as cotações e cria usuários
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;
grant select, insert, update, delete on all tables in schema public to authenticated;
revoke insert, update, delete on cotacoes from authenticated;
grant execute on function proposta_publica(text) to anon, authenticated;
grant execute on function categorias_com_lista() to authenticated;
revoke all on all tables in schema public from anon;
