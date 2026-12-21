-- Schema do Cartão Fidelidade (multi-tenant).
-- O mesmo arquivo roda no Supabase e no banco local do modo Sandbox (PGlite).

-- ---------------------------------------------------------------------------
-- Lojas
-- ---------------------------------------------------------------------------
create table public.tenants (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 60),
  name text not null check (length(name) between 1 and 80),
  logo_url text,
  bg_color text not null default '#062820' check (bg_color ~ '^#[0-9a-fA-F]{6}$'),
  fg_color text not null default '#ffffff' check (fg_color ~ '^#[0-9a-fA-F]{6}$'),
  label_color text not null default '#34d399' check (label_color ~ '^#[0-9a-fA-F]{6}$'),
  -- desenho usado nos carimbos do cartão
  stamp_icon text not null default 'star' check (stamp_icon in ('star', 'coffee', 'scissors', 'paw')),
  points_goal integer not null default 10 check (points_goal between 1 and 100),
  reward_name text not null check (length(reward_name) between 1 and 80),
  points_per_purchase integer not null default 1 check (points_per_purchase between 1 and 100),
  -- true: resgate zera os pontos; false: resgate subtrai a meta
  reset_on_redeem boolean not null default true,
  -- janela em que uma segunda pontuação no mesmo cartão é bloqueada (0 desliga)
  earn_cooldown_seconds integer not null default 60 check (earn_cooldown_seconds between 0 and 86400),
  -- se false, o cartão atualiza na carteira sem notificar o cliente
  notify_on_earn boolean not null default true,
  rules_text text not null default '',
  contact_whatsapp text,
  google_class_suffix text unique,
  proximity_radius_m integer check (proximity_radius_m > 0),
  created_at timestamptz not null default now()
);

create table public.tenant_locations (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  label text not null,
  address text not null default '',
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  relevant_text text not null default ''
);
create index tenant_locations_tenant_idx on public.tenant_locations (tenant_id);

create table public.tenant_users (
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null default 'staff' check (role in ('owner', 'staff')),
  primary key (tenant_id, user_id)
);
create index tenant_users_user_idx on public.tenant_users (user_id);

-- Equipe da Dev Bossle
create table public.super_admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);

-- ---------------------------------------------------------------------------
-- Clientes, cartões e pontos
-- ---------------------------------------------------------------------------
create table public.customers (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  name text not null check (length(name) between 1 and 80),
  whatsapp text not null check (whatsapp ~ '^[0-9]{12,13}$'), -- 55 + DDD + número
  created_at timestamptz not null default now(),
  unique (tenant_id, whatsapp),
  unique (id, tenant_id)
);

create table public.loyalty_cards (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  customer_id uuid not null unique,
  serial_number uuid not null unique default gen_random_uuid(), -- serialNumber do passe Apple
  public_token text not null unique check (length(public_token) >= 12), -- conteúdo do QR
  apple_auth_token text not null check (length(apple_auth_token) >= 16),
  points integer not null default 0 check (points >= 0),
  total_earned integer not null default 0 check (total_earned >= 0),
  rewards_redeemed integer not null default 0 check (rewards_redeemed >= 0),
  google_object_id text unique,
  apple_installed boolean not null default false,
  google_saved boolean not null default false,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  -- o cartão só pode apontar para cliente da mesma loja
  foreign key (customer_id, tenant_id) references public.customers (id, tenant_id) on delete cascade,
  unique (id, tenant_id)
);
create index loyalty_cards_tenant_idx on public.loyalty_cards (tenant_id, updated_at desc);

create table public.point_transactions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  card_id uuid not null,
  type text not null check (type in ('earn', 'redeem', 'adjust')),
  amount integer not null,
  points_after integer not null check (points_after >= 0),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  foreign key (card_id, tenant_id) references public.loyalty_cards (id, tenant_id) on delete cascade
);
create index point_transactions_tenant_idx on public.point_transactions (tenant_id, created_at desc);
create index point_transactions_card_idx on public.point_transactions (card_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Integrações (usadas só pelo servidor)
-- ---------------------------------------------------------------------------
create table public.apple_devices (
  device_library_identifier text primary key,
  push_token text not null,
  updated_at timestamptz not null default now()
);

create table public.apple_registrations (
  device_library_identifier text not null
    references public.apple_devices (device_library_identifier) on delete cascade,
  pass_type_identifier text not null,
  serial_number uuid not null references public.loyalty_cards (serial_number) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (device_library_identifier, pass_type_identifier, serial_number)
);
create index apple_registrations_serial_idx on public.apple_registrations (serial_number);

create table public.wallet_logs (
  id uuid primary key default gen_random_uuid(),
  source text not null check (source in ('apple', 'google')),
  level text not null default 'info' check (level in ('info', 'error')),
  message text not null,
  created_at timestamptz not null default now()
);

create table public.google_callbacks (
  id uuid primary key default gen_random_uuid(),
  google_object_id text not null,
  event_type text not null check (event_type in ('save', 'del')),
  nonce text unique,
  created_at timestamptz not null default now()
);

-- Contador de tentativas (login e cadastro). Fica no banco porque na Vercel
-- cada instância tem a própria memória.
create table public.rate_limits (
  key text primary key,
  hits integer not null,
  window_start timestamptz not null
);

-- ---------------------------------------------------------------------------
-- Limite de 10 locais por loja (Apple e Google)
-- ---------------------------------------------------------------------------
create function public.enforce_location_limit() returns trigger
language plpgsql set search_path = '' as $$
begin
  -- trava a loja para que duas inserções simultâneas não passem do limite
  perform 1 from public.tenants where id = new.tenant_id for no key update;
  if (select count(*) from public.tenant_locations
      where tenant_id = new.tenant_id and id <> new.id) >= 10 then
    raise exception 'location_limit';
  end if;
  return new;
end $$;

create trigger tenant_locations_limit
  before insert or update of tenant_id on public.tenant_locations
  for each row execute function public.enforce_location_limit();
