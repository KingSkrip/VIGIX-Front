
export type IncidentStatus = 'pending' | 'reviewing' | 'resolved' | 'rejected';
export type IncidentPriority = 'low' | 'medium' | 'high' | 'critical';

export interface IncidentItem {
  id: number;
  patrol_run_id: number;
  guard_id: number;
  guard_name: string;
  qr_point_id: number | null;
  qr_point_name: string | null;
  qr_point_code: string | null;
  company_id: number;
  incident_type: string;
  title: string;
  description: string;
  priority: IncidentPriority;
  status: IncidentStatus;
  resolved_by: number | null;
  resolved_by_name: string | null;
  resolution_notes: string | null;
  reported_at: string | null; // ISO 8601
  resolved_at: string | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface IncidentFilters {
  status?: IncidentStatus;
  priority?: IncidentPriority;
  guard_id?: number;
  qr_point_id?: number;
  patrol_run_id?: number;
  from?: string; // "YYYY-MM-DD" (desde las 00:00:00)
  to?: string; // "YYYY-MM-DD" (hasta las 23:59:59)
  search?: string; // busca en title y description
  per_page?: number; // 1 - 100 (default 15)
  page?: number;
}

export interface IncidentCreatePayload {
  patrol_run_id: number;
  qr_point_id?: number | null;
  incident_type: string; // max 80
  title: string; // max 150
  description: string;
  priority?: IncidentPriority; // default 'medium'
}

export interface IncidentStatusPayload {
  status: 'reviewing' | 'resolved' | 'rejected';
  resolution_notes?: string | null; // obligatorio si status = 'resolved' o 'rejected'
}

export interface IncidentResponse {
  data: IncidentItem;
}