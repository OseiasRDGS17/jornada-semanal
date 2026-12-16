-- ============================================================================
-- Schema do Supabase para o projeto Jornada Semanal (Missões em Grupo)
-- Como usar:
-- 1. Crie um projeto gratuito em https://supabase.com usando sua conta do GitHub.
-- 2. No menu lateral, clique em "SQL Editor" -> "New query".
-- 3. Cole todo este arquivo e clique em "Run".
-- ============================================================================

create extension if not exists "pgcrypto";

-- 1. Tokens de acesso com validade (compartilhados no WhatsApp)
create table if not exists public.access_tokens (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  expires_at timestamptz not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 2. Participantes (celular único para evitar duplicidade; nunca exibido no painel)
create table if not exists public.participants (
  id uuid primary key default gen_random_uuid(),
  phone text not null unique,
  nickname text default '',
  created_at timestamptz not null default now()
);

-- 3. Missões (semanais e fixas diárias, com suporte a check único e validade)
create table if not exists public.missions (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text default '',
  type text not null check (type in ('weekly', 'fixed')),
  tracking_mode text not null default 'daily' check (tracking_mode in ('daily', 'single')),
  target_days integer not null default 7 check (target_days between 1 and 7),
  start_date date,
  end_date date,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 4. Incentivos com citação vinculados às missões (1 ou vários por missão)
create table if not exists public.mission_encouragements (
  id uuid primary key default gen_random_uuid(),
  mission_id uuid not null references public.missions(id) on delete cascade,
  text text not null,
  citation text default '',
  created_at timestamptz not null default now()
);

-- 5. Leituras / frases do dia (ex.: páginas do Diário da Juventude até a data do encontro)
create table if not exists public.daily_readings (
  id uuid primary key default gen_random_uuid(),
  reading_date date not null unique,
  title text default '',
  content text not null,
  citation text default '',
  created_at timestamptz not null default now()
);

-- 6. Registros diários (check-ins)
create table if not exists public.checkins (
  id uuid primary key default gen_random_uuid(),
  participant_id uuid not null references public.participants(id) on delete cascade,
  mission_id uuid not null references public.missions(id) on delete cascade,
  week_key text not null,
  checkin_date date not null,
  created_at timestamptz not null default now(),
  unique (participant_id, mission_id, checkin_date)
);

-- Índices para consultas rápidas
create index if not exists idx_checkins_week_key on public.checkins(week_key);
create index if not exists idx_encouragements_mission on public.mission_encouragements(mission_id);
create index if not exists idx_daily_readings_date on public.daily_readings(reading_date);

-- Permissões de tabela para a chave pública (anon / publishable)
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to anon, authenticated;

-- Permissões (RLS simplificado para grupo fechado e confiável)
alter table public.access_tokens enable row level security;
alter table public.participants enable row level security;
alter table public.missions enable row level security;
alter table public.mission_encouragements enable row level security;
alter table public.daily_readings enable row level security;
alter table public.checkins enable row level security;

create policy "allow_all_access_tokens" on public.access_tokens for all using (true) with check (true);
create policy "allow_all_participants" on public.participants for all using (true) with check (true);
create policy "allow_all_missions" on public.missions for all using (true) with check (true);
create policy "allow_all_mission_encouragements" on public.mission_encouragements for all using (true) with check (true);
create policy "allow_all_daily_readings" on public.daily_readings for all using (true) with check (true);
create policy "allow_all_checkins" on public.checkins for all using (true) with check (true);

-- Dados iniciais de exemplo
insert into public.access_tokens (code, expires_at, active)
values ('SEMANA2026', now() + interval '14 days', true)
on conflict (code) do nothing;

insert into public.missions (title, description, type, tracking_mode, target_days, start_date, end_date, active)
values
  ('Realizar 5 minutos de Daimoku', 'Reserve ao menos 5 minutinhos por dia nesta semana para recitar Daimoku com calma e foco.', 'weekly', 'daily', 7, null, null, true),
  ('Realizar o Gongyo de Ano Novo', 'Iniciar 2027 com determinação renovada realizando o Gongyo de Ano Novo.', 'weekly', 'single', 1, '2027-01-01', '2027-01-04', true),
  ('Realizar o Gongyo', 'Prática diária de manhã ou à noite, no seu ritmo.', 'fixed', 'daily', 7, null, null, true),
  ('Ler um incentivo', 'Ler uma passagem, orientação ou incentivo do dia.', 'fixed', 'daily', 7, null, null, true),
  ('Dormir um sono com qualidade', 'Cuidar do descanso para ter disposição nas atividades e no dia a dia.', 'fixed', 'daily', 7, null, null, true);

-- ============================================================================
-- Migração rápida para bancos já existentes (rode apenas se já criou antes)
-- ============================================================================
-- alter table public.missions
--   add column if not exists tracking_mode text not null default 'daily' check (tracking_mode in ('daily', 'single')),
--   add column if not exists start_date date,
--   add column if not exists end_date date;
--
-- insert into public.missions (title, description, type, tracking_mode, target_days, start_date, end_date, active)
-- values ('Realizar o Gongyo de Ano Novo', 'Iniciar 2027 com determinação renovada realizando o Gongyo de Ano Novo.', 'weekly', 'single', 1, '2027-01-01', '2027-01-04', true);
