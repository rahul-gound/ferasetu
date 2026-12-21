import type { Context } from 'hono';

export interface Env {
  DB: D1Database;
  REALTIME_HUB?: DurableObjectNamespace;
  WORKOS_CLIENT_ID?: string;
  WORKOS_API_KEY?: string;
  PAGES_ORIGIN?: string;
  ADMIN_USER_IDS?: string;
  AI_ENDPOINT?: string;
  API_AI?: string;
  CASHFREE_APP_ID?: string;
  CASHFREE_SECRET_KEY?: string;
  WHATSAPP_CONNECTOR_URL?: string;
  WHATSAPP_INTERNAL_SECRET?: string;
  ENVIRONMENT?: string;
  NODE_ENV?: string;
}

export interface AuthenticatedMerchant {
  id: string;
  email: string;
  organization_id: string | null;
  role?: string;
}

export interface AppVariables {
  merchant?: AuthenticatedMerchant;
  requestId: string;
}

export interface AppEnv {
  Bindings: Env;
  Variables: AppVariables;
}

export type AppContext = Context<AppEnv>;

export function requireMerchant(c: AppContext): AuthenticatedMerchant | Response {
  const merchant = c.get('merchant');
  if (!merchant || !merchant.id) {
    return c.json({ error: 'Authentication required' }, 401);
  }
  return merchant;
}

export function getTenantScope(merchant: AuthenticatedMerchant): {
  column: 'organization_id' | 'user_id';
  value: string;
} {
  if (merchant.organization_id) {
    return { column: 'organization_id', value: merchant.organization_id };
  }
  return { column: 'user_id', value: merchant.id };
}
