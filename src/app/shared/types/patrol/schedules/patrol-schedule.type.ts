
export type PatrolScheduleStatus =
    | 'generated'
    | 'assigned'
    | 'in_progress'
    | 'completed'
    | 'incomplete'
    | 'cancelled';

export interface PatrolScheduleItem {
    id: number;
    policy: { id: number; name: string };
    company: { id: number; name: string | null };
    scheduled_date: string; // "YYYY-MM-DD"
    patrol_number: number;
    planned_start_at: string | null; // ISO 8601
    planned_end_at: string | null; // ISO 8601
    generation_reference: string | null;
    status: PatrolScheduleStatus;
    generated_at: string | null;
}

export interface PatrolScheduleRun {
    id: number;
    status: string;
    guard: { id: number; name: string };
    total_points: number;
    completed_points: number;
}

/** El detalle (show) agrega los recorridos de la programación */
export interface PatrolScheduleDetail extends PatrolScheduleItem {
    runs: PatrolScheduleRun[];
}

export interface PatrolScheduleFilters {
    company_id?: number; // solo superadmin global
    policy_id?: number;
    status?: PatrolScheduleStatus;
    date_from?: string; // "YYYY-MM-DD"
    date_to?: string; // "YYYY-MM-DD"
    per_page?: number; // 5 - 100
    page?: number;
}

export interface PatrolScheduleGeneratePayload {
    policy_id: number;
    date_from: string; // "YYYY-MM-DD", hoy o posterior
    date_to?: string | null; // >= date_from, rango máximo 31 días
}

export interface PatrolScheduleGenerateResponse {
    message: string;
    data: { reference: string; created: number; skipped: number };
}

export interface PatrolScheduleUpdatePayload {
    planned_start_at: string; // fecha/hora ISO
    planned_end_at: string; // posterior a planned_start_at
}

export interface PatrolScheduleResponse {
    message?: string;
    data: PatrolScheduleItem;
}

export interface PatrolScheduleDetailResponse {
    data: PatrolScheduleDetail;
}