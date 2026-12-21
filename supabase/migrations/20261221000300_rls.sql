-- Isolamento entre lojas. Tudo começa fechado e só abre o que está listado aqui.
-- Lojista: lê os dados das próprias lojas. Super admin: lê tudo.
-- Pontos mudam só pelas funções earn_points e redeem_reward.
-- Visitante anônimo não acessa nenhuma tabela: as páginas públicas passam pelo servidor.

alter table public.tenants enable row level security;
alter table public.tenant_locations enable row level security;
alter table public.tenant_users enable row level security;
alter table public.super_admins enable row level security;
alter table public.customers enable row level security;
alter table public.loyalty_cards enable row level security;
alter table public.point_transactions enable row level security;
alter table public.apple_devices enable row level security;
alter table public.apple_registrations enable row level security;
alter table public.wallet_logs enable row level security;
alter table public.google_callbacks enable row level security;
alter table public.rate_limits enable row level security;

revoke all on all tables in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;

grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to service_role;
grant execute on all functions in schema public to service_role;

-- Leitura
grant select on public.tenants, public.tenant_locations, public.tenant_users,
  public.super_admins, public.customers, public.point_transactions to authenticated;
-- apple_auth_token fica de fora: é segredo entre o servidor e o iPhone
grant select (id, tenant_id, customer_id, serial_number, public_token, points, total_earned,
  rewards_redeemed, apple_installed, google_saved, updated_at, created_at)
  on public.loyalty_cards to authenticated;

create policy tenants_select on public.tenants for select to authenticated
  using (public.is_tenant_member(id));
create policy locations_select on public.tenant_locations for select to authenticated
  using (public.is_tenant_member(tenant_id));
create policy tenant_users_select on public.tenant_users for select to authenticated
  using (user_id = (select auth.uid()) or public.is_tenant_owner(tenant_id));
create policy super_admins_select on public.super_admins for select to authenticated
  using (user_id = (select auth.uid()));
create policy customers_select on public.customers for select to authenticated
  using (public.is_tenant_member(tenant_id));
create policy cards_select on public.loyalty_cards for select to authenticated
  using (public.is_tenant_member(tenant_id));
create policy transactions_select on public.point_transactions for select to authenticated
  using (public.is_tenant_member(tenant_id));

-- Escrita: o dono ajusta o cartão da loja. O slug fica de fora porque trocá-lo
-- quebraria o QR já impresso no balcão.
grant update (name, logo_url, bg_color, fg_color, label_color, stamp_icon, points_goal,
  reward_name, points_per_purchase, reset_on_redeem, earn_cooldown_seconds, notify_on_earn,
  rules_text, contact_whatsapp, proximity_radius_m) on public.tenants to authenticated;
create policy tenants_update on public.tenants for update to authenticated
  using (public.is_tenant_owner(id)) with check (public.is_tenant_owner(id));

grant insert, update, delete on public.tenant_locations to authenticated;
create policy locations_insert on public.tenant_locations for insert to authenticated
  with check (public.is_tenant_owner(tenant_id));
create policy locations_update on public.tenant_locations for update to authenticated
  using (public.is_tenant_owner(tenant_id)) with check (public.is_tenant_owner(tenant_id));
create policy locations_delete on public.tenant_locations for delete to authenticated
  using (public.is_tenant_owner(tenant_id));

-- Funções
grant execute on function public.is_super_admin(), public.is_tenant_member(uuid),
  public.is_tenant_owner(uuid), public.earn_points(uuid, integer),
  public.redeem_reward(uuid) to authenticated;
