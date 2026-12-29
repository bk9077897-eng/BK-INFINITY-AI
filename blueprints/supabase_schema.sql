-- BK INFINITY AI — Supabase PostgreSQL Schema & Row Level Security (RLS)
-- Migration: 0001_initial_schema.sql

create extension if not exists "pgcrypto";

-- 1. User Profiles (extends auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  email text not null unique,
  role text not null default 'creator' check (role in ('creator', 'admin')),
  plan_id text not null default 'free' check (plan_id in ('free', 'pro', 'studio')),
  credits integer not null default 120 check (credits >= 0),
  suspended boolean not null default false,
  created_at timestamptz not null default now(),
  last_active_at timestamptz not null default now()
);

-- 2. Credit Wallet Ledger (append-only audit log)
create table if not exists public.credit_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  amount integer not null,
  balance_after integer not null check (balance_after >= 0),
  tx_type text not null check (tx_type in (
    'signup_bonus', 'generation', 'refund', 'topup',
    'subscription', 'marketplace_buy', 'marketplace_sale', 'admin_adjust'
  )),
  description text not null,
  external_payment_ref text,
  created_at timestamptz not null default now()
);

-- 3. Saved Creator Projects (Images, Videos, Prompts, Character Bibles)
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  project_type text not null check (project_type in ('image', 'video', 'prompt', 'character')),
  title text not null,
  prompt text not null,
  negative_prompt text,
  model text not null,
  aspect_ratio text,
  resolution text,
  duration text,
  storage_path text,
  mime_type text,
  structured_data jsonb,
  credits_used integer not null default 0,
  published_to_marketplace boolean not null default false,
  created_at timestamptz not null default now()
);

-- 4. Template Library & Marketplace
create table if not exists public.templates (
  id uuid primary key default gen_random_uuid(),
  author_id uuid references public.profiles(id) on delete set null,
  author_name text not null,
  title text not null,
  category text not null,
  template_type text not null check (template_type in ('image', 'video', 'prompt', 'character')),
  description text not null,
  prompt text not null,
  negative_prompt text,
  aspect_ratio text not null default '16:9',
  preview_storage_path text,
  is_official boolean not null default false,
  price_credits integer not null default 0 check (price_credits >= 0),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  uses_count integer not null default 0,
  featured boolean not null default false,
  created_at timestamptz not null default now()
);

-- 5. Marketplace Purchases
create table if not exists public.marketplace_purchases (
  id uuid primary key default gen_random_uuid(),
  buyer_id uuid not null references public.profiles(id) on delete cascade,
  template_id uuid not null references public.templates(id) on delete cascade,
  price_credits integer not null check (price_credits >= 0),
  created_at timestamptz not null default now(),
  unique (buyer_id, template_id)
);

-- 6. AI Usage Analytics & Monitoring Logs
create table if not exists public.generation_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  module_type text not null,
  model text not null,
  credits_charged integer not null default 0,
  status text not null check (status in ('succeeded', 'failed')),
  error_message text,
  latency_ms integer not null default 0,
  created_at timestamptz not null default now()
);

-- Indexes
create index if not exists idx_projects_user_created on public.projects(user_id, created_at desc);
create index if not exists idx_tx_user_created on public.credit_transactions(user_id, created_at desc);
create index if not exists idx_templates_status_cat on public.templates(status, category);
create index if not exists idx_gen_logs_created on public.generation_logs(created_at desc);

-- Enable Row Level Security
alter table public.profiles enable row level security;
alter table public.credit_transactions enable row level security;
alter table public.projects enable row level security;
alter table public.templates enable row level security;
alter table public.marketplace_purchases enable row level security;
alter table public.generation_logs enable row level security;

-- Helper: check if current auth user is admin
create or replace function public.is_admin()
returns boolean language sql stable security definer as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and suspended = false
  );
$$;

-- RLS Policies
create policy "Users view own profile" on public.profiles
  for select using (id = auth.uid() or public.is_admin());

create policy "Users update display name only" on public.profiles
  for update using (id = auth.uid())
  with check (id = auth.uid() and role = (select role from public.profiles where id = auth.uid()));

create policy "Users view own credit ledger" on public.credit_transactions
  for select using (user_id = auth.uid() or public.is_admin());

create policy "Users manage own projects" on public.projects
  for all using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid());

create policy "Anyone reads approved templates" on public.templates
  for select using (status = 'approved' or author_id = auth.uid() or public.is_admin());

create policy "Users submit pending templates" on public.templates
  for insert with check (author_id = auth.uid() and status = 'pending');

create policy "Users view own purchases" on public.marketplace_purchases
  for select using (buyer_id = auth.uid() or public.is_admin());

create policy "Admins view all generation logs" on public.generation_logs
  for select using (public.is_admin() or user_id = auth.uid());

-- Storage Buckets (run in Supabase SQL editor)
-- insert into storage.buckets (id, name, public) values ('creator-assets', 'creator-assets', false)
-- on conflict (id) do nothing;
