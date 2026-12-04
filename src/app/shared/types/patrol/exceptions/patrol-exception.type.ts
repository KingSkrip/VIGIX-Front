export type PatrolExceptionType =
  | 'access_blocked'
  | 'device_failure'
  | 'safety_risk'
  | 'route_change'
  | 'other';

export type PatrolExceptionStatus = 'pending' | 'approved' | 'rejected';

export interface PatrolExceptionItem {
  id: number;
  patrol_run_id: number;
  run_point_id: number | null;
  point_name: string | null;
  point_code: string | null;
  company_id: number;
  exception_type: PatrolExceptionType;
  reason: string;
  status: PatrolExceptionStatus;
  requested_by: number;
  requested_by_name: string;
  approved_by: number | null;
  approved_by_name: string | null; // puede llegar "" si no hay aprobador (TRIM de CONCAT)
  requested_at: string | null; // ISO 8601
  decided_at: string | null;
  created_at: string | null;
  updated_at: string | null;
  [key: string]: unknown; // select x.*
}

export interface PatrolExceptionFilters {
  status?: PatrolExceptionStatus;
  type?: PatrolExceptionType; // el filtro es "type", la columna "exception_type"
  patrol_run_id?: number;
  guard_id?: number; // filtra por requested_by
  from?: string; // "YYYY-MM-DD"
  to?: string; // "YYYY-MM-DD"
  per_page?: number; // 1 - 100 (default 15)
  page?: number;
}

export interface PatrolExceptionCreatePayload {
  patrol_run_id: number;
  run_point_id?: number | null;
  exception_type: PatrolExceptionType;
  reason: string; // max 2000
}

export interface PatrolExceptionDecisionPayload {
  comment?: string | null; // max 500, se manda al guardia en la notificación
}

export interface PatrolExceptionResponse {
  data: PatrolExceptionItem;
}