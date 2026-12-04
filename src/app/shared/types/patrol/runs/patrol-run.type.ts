
export type PatrolRunStatus =
  | 'assigned'
  | 'in_progress'
  | 'completed'
  | 'incomplete'
  | 'missed'
  | 'cancelled';

/** Estados de un punto. 'pending' y 'missed' los usa el back; 'completed', 'late' y 'exception' cuentan como avance */
export type PatrolRunPointStatus = 'pending' | 'completed' | 'late' | 'exception' | 'missed';

export interface PatrolRunItem {
  id: number;
  schedule_id: number;
  guard_id: number;
  guard_name: string;
  shift_id: number | null;
  company_id: number;
  policy_id: number;
  scheduled_date: string; // "YYYY-MM-DD" (plano, sin ISO)
  planned_start_at: string | null; // ISO 8601
  planned_end_at: string | null; // ISO 8601
  total_points: number;
  completed_points: number;
  status: PatrolRunStatus;
  started_at: string | null;
  finished_at: string | null;
  completion_notes: string | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface PatrolRunPoint {
  id: number;
  patrol_run_id: number;
  qr_point_id: number;
  point_name: string;
  point_code: string;
  wing_name: string | null;
  sequence_number: number;
  planned_at: string | null;
  scanned_at: string | null;
  status: PatrolRunPointStatus;
  created_at: string | null;
  updated_at: string | null;
  [key: string]: unknown; // el back devuelve la fila completa (select *)
}

/** El detalle agrega los puntos del recorrido */
export interface PatrolRunDetail extends PatrolRunItem {
  points: PatrolRunPoint[];
}

export interface PatrolRunFilters {
  status?: PatrolRunStatus;
  guard_id?: number;
  date_from?: string; // "YYYY-MM-DD"
  date_to?: string; // "YYYY-MM-DD"
  per_page?: number; // 1 - 100 (default 20)
  page?: number;
}

export interface PatrolRunCreatePayload {
  schedule_id: number;
  guard_id: number;
}

export interface PatrolRunDetailResponse {
  data: PatrolRunDetail;
}