export interface AuditLogItem {
    id: number;
    user_id: number | null;
    device_id: number | null;
    company_id: number | null;
    user_name: string; // "" si el registro no tiene usuario (TRIM de CONCAT)
    user_email: string | null;
    event: string; // ej. 'shift.created', 'patrol.finished'
    module: string; // ej. 'shifts', 'patrol_runs'
    auditable_type: string | null; // ej. 'shift', 'patrol_run'
    auditable_id: number | null;
    old_values: Record<string, unknown> | null; // ya decodificado por el back
    new_values: Record<string, unknown> | null;
    ip_address: string | null;
    user_agent: string | null;
    description: string | null;
    created_at: string | null; // ISO 8601
    [key: string]: unknown; // select a.*
}

export interface AuditLogFilters {
    module?: string;
    event?: string;
    user_id?: number;
    auditable_type?: string;
    auditable_id?: number;
    from?: string; // "YYYY-MM-DD" (UTC, desde 00:00:00)
    to?: string; // "YYYY-MM-DD" (UTC, hasta 23:59:59)
    search?: string; // busca en description y event
    per_page?: number; // 1 - 100 (default 15)
    page?: number;
}

export interface AuditLogResponse {
    data: AuditLogItem;
}

export interface AuditFiltersResponse {
    data: {
        modules: string[];
        events: string[];
    };
}

export type LoginAttemptMethod = 'password' | 'passkey';

export interface LoginAttemptItem {
    id: number;
    user_id: number | null;
    user_name: string; // "" si el intento no se ligó a un usuario
    company_id: number | null;
    email: string | null;
    ip_address: string | null;
    authentication_method: LoginAttemptMethod;
    successful: boolean | 0 | 1; // columna tinyint: puede llegar 0/1
    failure_reason: string | null;
    attempted_at: string | null; // ISO 8601
    [key: string]: unknown; // select l.*
}

export interface LoginAttemptFilters {
    successful?: 0 | 1;
    method?: LoginAttemptMethod;
    failure_reason?: string;
    user_id?: number;
    email?: string; // búsqueda parcial (LIKE)
    ip?: string; // coincidencia exacta
    from?: string; // "YYYY-MM-DD" (UTC)
    to?: string; // "YYYY-MM-DD" (UTC)
    per_page?: number; // 1 - 100 (default 15)
    page?: number;
}