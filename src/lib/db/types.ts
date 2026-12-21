// Uma interface pequena com duas implementações: Supabase e banco local (Sandbox).
// As regras de negócio ficam em funções SQL, iguais nos dois casos.

export type Tenant = {
  id: string;
  slug: string;
  name: string;
  logo_url: string | null;
  bg_color: string;
  fg_color: string;
  label_color: string;
  stamp_icon: StampIcon;
  points_goal: number;
  reward_name: string;
  points_per_purchase: number;
  reset_on_redeem: boolean;
  earn_cooldown_seconds: number;
  notify_on_earn: boolean;
  rules_text: string;
  contact_whatsapp: string | null;
  google_class_suffix: string | null;
  proximity_radius_m: number | null;
  created_at: string;
};
export type StampIcon = "star" | "coffee" | "scissors" | "paw";

export type TenantLocation = {
  id: string;
  tenant_id: string;
  label: string;
  address: string;
  latitude: number;
  longitude: number;
  relevant_text: string;
};
export type TenantUser = { tenant_id: string; user_id: string; role: "owner" | "staff" };
export type Customer = {
  id: string;
  tenant_id: string;
  name: string;
  whatsapp: string;
  created_at: string;
};
export type LoyaltyCard = {
  id: string;
  tenant_id: string;
  customer_id: string;
  serial_number: string;
  public_token: string;
  /** Só o papel de serviço lê esta coluna. */
  apple_auth_token: string;
  points: number;
  total_earned: number;
  rewards_redeemed: number;
  google_object_id: string | null;
  apple_installed: boolean;
  google_saved: boolean;
  updated_at: string;
  created_at: string;
};
export type PointTransaction = {
  id: string;
  tenant_id: string;
  card_id: string;
  type: "earn" | "redeem" | "adjust";
  amount: number;
  points_after: number;
  created_by: string | null;
  created_at: string;
};

export type Tables = {
  tenants: Tenant;
  tenant_locations: TenantLocation;
  tenant_users: TenantUser;
  super_admins: { user_id: string };
  customers: Customer;
  loyalty_cards: LoyaltyCard;
  point_transactions: PointTransaction;
};
export type TableName = keyof Tables;

export type PointsResult = { points: number; points_goal: number; amount: number };
export type Functions = {
  earn_points: { args: { p_card: string; p_amount?: number }; row: PointsResult };
  redeem_reward: { args: { p_card: string }; row: PointsResult };
  register_customer: {
    args: {
      p_tenant: string;
      p_name: string;
      p_whatsapp: string;
      p_public_token: string;
      p_apple_auth_token: string;
    };
    row: { public_token: string; created: boolean };
  };
  hit_rate_limit: {
    args: { p_key: string; p_max: number; p_window_seconds: number };
    row: boolean;
  };
};

export type Filter<T> = {
  [K in keyof T & string]?: T[K] | { in: NonNullable<T[K]>[] } | { gte: T[K] };
};
export type SelectOptions<T, C extends keyof T & string> = {
  columns: readonly C[];
  where?: Filter<T>;
  orderBy?: { column: keyof T & string; ascending?: boolean };
  /** Obrigatório: nenhuma listagem sai sem teto. */
  limit: number;
};

export interface Db {
  select<N extends TableName, C extends keyof Tables[N] & string>(
    table: N,
    options: SelectOptions<Tables[N], C>,
  ): Promise<Pick<Tables[N], C>[]>;
  count<N extends TableName>(table: N, where?: Filter<Tables[N]>): Promise<number>;
  /** Executa a função e devolve a primeira linha (ou o valor, se for escalar). */
  call<F extends keyof Functions>(
    fn: F,
    args: Functions[F]["args"],
  ): Promise<Functions[F]["row"] | undefined>;
}

/** Erro previsto, levantado pelas funções SQL (ex.: earn_cooldown). */
export class DbRuleError extends Error {
  constructor(
    readonly code: string,
    readonly detail?: string,
  ) {
    super(code);
    this.name = "DbRuleError";
  }
}
