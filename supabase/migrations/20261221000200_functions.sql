-- Regras de pontos em funções do banco: leitura, validação e gravação acontecem
-- na mesma transação, com o cartão travado. Dois toques no "+1" não contam em dobro.

create function public.is_super_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.super_admins where user_id = (select auth.uid()));
$$;

create function public.is_tenant_member(p_tenant uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.tenant_users
    where tenant_id = p_tenant and user_id = (select auth.uid())
  ) or public.is_super_admin();
$$;

create function public.is_tenant_owner(p_tenant uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.tenant_users
    where tenant_id = p_tenant and user_id = (select auth.uid()) and role = 'owner'
  ) or public.is_super_admin();
$$;

-- Pontua um cartão. Sem p_amount, usa os pontos por compra da loja.
create function public.earn_points(p_card uuid, p_amount integer default null)
returns table (points integer, points_goal integer, amount integer)
language plpgsql security definer set search_path = '' as $$
declare
  c public.loyalty_cards;
  t public.tenants;
  v_amount integer;
  v_last timestamptz;
  v_wait integer;
begin
  select * into c from public.loyalty_cards lc where lc.id = p_card for update;
  -- cartão de outra loja responde igual a cartão inexistente
  if not found or not public.is_tenant_member(c.tenant_id) then
    raise exception 'card_not_found';
  end if;
  select * into t from public.tenants tt where tt.id = c.tenant_id;

  v_amount := coalesce(p_amount, t.points_per_purchase);
  if v_amount < 1 or v_amount > 100 then
    raise exception 'invalid_amount';
  end if;

  if t.earn_cooldown_seconds > 0 then
    select max(pt.created_at) into v_last from public.point_transactions pt
      where pt.card_id = c.id and pt.type = 'earn';
    v_wait := ceil(extract(epoch from
      v_last + make_interval(secs => t.earn_cooldown_seconds) - clock_timestamp()));
    if v_wait > 0 then
      raise exception 'earn_cooldown' using detail = v_wait::text;
    end if;
  end if;

  update public.loyalty_cards lc
    set points = lc.points + v_amount, total_earned = lc.total_earned + v_amount,
        updated_at = clock_timestamp()
    where lc.id = c.id returning * into c;
  insert into public.point_transactions
    (tenant_id, card_id, type, amount, points_after, created_by, created_at)
    values (c.tenant_id, c.id, 'earn', v_amount, c.points, auth.uid(), clock_timestamp());

  return query select c.points, t.points_goal, v_amount;
end $$;

-- Resgata o prêmio: zera os pontos ou subtrai a meta, conforme a loja.
create function public.redeem_reward(p_card uuid)
returns table (points integer, points_goal integer, amount integer)
language plpgsql security definer set search_path = '' as $$
declare
  c public.loyalty_cards;
  t public.tenants;
  v_new integer;
  v_delta integer;
begin
  select * into c from public.loyalty_cards lc where lc.id = p_card for update;
  if not found or not public.is_tenant_member(c.tenant_id) then
    raise exception 'card_not_found';
  end if;
  select * into t from public.tenants tt where tt.id = c.tenant_id;

  if c.points < t.points_goal then
    raise exception 'not_enough_points' using detail = (t.points_goal - c.points)::text;
  end if;

  v_new := case when t.reset_on_redeem then 0 else c.points - t.points_goal end;
  v_delta := v_new - c.points;
  update public.loyalty_cards lc
    set points = v_new, rewards_redeemed = lc.rewards_redeemed + 1,
        updated_at = clock_timestamp()
    where lc.id = c.id;
  insert into public.point_transactions
    (tenant_id, card_id, type, amount, points_after, created_by, created_at)
    values (c.tenant_id, c.id, 'redeem', v_delta, v_new, auth.uid(), clock_timestamp());

  return query select v_new, t.points_goal, v_delta;
end $$;

-- Cadastro no balcão. Se o WhatsApp já existe na loja, devolve o cartão existente.
create function public.register_customer(
  p_tenant uuid, p_name text, p_whatsapp text, p_public_token text, p_apple_auth_token text
) returns table (public_token text, created boolean)
language plpgsql set search_path = '' as $$
declare
  v_customer uuid;
begin
  insert into public.customers (tenant_id, name, whatsapp)
    values (p_tenant, p_name, p_whatsapp)
    on conflict (tenant_id, whatsapp) do nothing
    returning id into v_customer;

  if v_customer is null then
    return query
      select lc.public_token, false from public.loyalty_cards lc
      join public.customers cu on cu.id = lc.customer_id
      where cu.tenant_id = p_tenant and cu.whatsapp = p_whatsapp;
    return;
  end if;

  insert into public.loyalty_cards (tenant_id, customer_id, public_token, apple_auth_token)
    values (p_tenant, v_customer, p_public_token, p_apple_auth_token);
  return query select p_public_token, true;
end $$;

-- Conta uma tentativa e diz se ainda está dentro do limite da janela.
create function public.hit_rate_limit(p_key text, p_max integer, p_window_seconds integer)
returns boolean
language plpgsql set search_path = '' as $$
declare
  v_hits integer;
begin
  -- limpeza ocasional das janelas antigas
  if random() < 0.02 then
    delete from public.rate_limits where window_start < now() - interval '1 day';
  end if;
  insert into public.rate_limits as r (key, hits, window_start) values (p_key, 1, now())
    on conflict (key) do update set
      hits = case when r.window_start < now() - make_interval(secs => p_window_seconds)
                  then 1 else r.hits + 1 end,
      window_start = case when r.window_start < now() - make_interval(secs => p_window_seconds)
                  then now() else r.window_start end
    returning hits into v_hits;
  return v_hits <= p_max;
end $$;
