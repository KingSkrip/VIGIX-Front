export type SessionStatus = 'active' | 'expired' | 'closed' | 'revoked';

export interface SessionItem {
  id: number;
  session_uuid: string;
  status: SessionStatus;
  user: { id: number; name: string; email: string };
  device: { id: number; name: string | null } | null;
  ip_address: string | null;
  user_agent: string | null;
  started_at: string | null;
  last_activity_at: string | null;
  expires_at: string | null;
  ended_at: string | null;
  termination_reason: string | null;
}

export interface SessionFilters {
  status?: SessionStatus;
  user_id?: number;
  company_id?: number; // solo superadmin
  search?: string;
  per_page?: number; // 5 - 100
  page?: number;
}

export interface RevokeResponse {
  message: string;
  data: SessionItem;
}