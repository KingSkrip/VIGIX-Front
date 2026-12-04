/** 1 = lunes ... 7 = domingo */
export type WeekDay = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export interface PatrolPolicyItem {
  id: number;
  name: string;
  description: string | null;
  company: { id: number; name: string | null };
  shift: { id: number; name: string | null } | null;
  patrols_per_day: number;
  coverage_type: string; // el back siempre guarda 'all'
  randomize_order: boolean;
  randomize_schedule: boolean;
  window_start: string; // "HH:mm"
  window_end: string; // "HH:mm"
  start_tolerance_minutes: number;
  end_tolerance_minutes: number;
  minimum_interval_minutes: number;
  active_days: number[];
  is_active: boolean;
  created_at: string | null;
  updated_at: string | null;
}

export interface PatrolPolicyFilters {
  company_id?: number; // solo superadmin global
  shift_id?: number;
  is_active?: boolean;
  search?: string;
  per_page?: number; // 5 - 100
  page?: number;
}

export interface PatrolPolicyCreatePayload {
  company_id?: number | null; // obligatorio solo para superadmin global
  shift_id?: number | null;
  name: string; // max 120
  description?: string | null;
  patrols_per_day: number; // 1 - 48
  randomize_order?: boolean | null;
  randomize_schedule?: boolean | null;
  window_start: string; // "HH:mm"
  window_end: string; // "HH:mm", distinta de window_start
  start_tolerance_minutes?: number | null; // 0 - 240
  end_tolerance_minutes?: number | null; // 0 - 240
  minimum_interval_minutes?: number | null; // 1 - 1440
  active_days: WeekDay[]; // mínimo 1, sin repetidos
  is_active?: boolean | null;
}

/** company_id no se puede cambiar; is_active mejor por /status */
export type PatrolPolicyUpdatePayload = Partial<Omit<PatrolPolicyCreatePayload, 'company_id'>>;

export interface PatrolPolicyResponse {
  message?: string;
  data: PatrolPolicyItem;
}
