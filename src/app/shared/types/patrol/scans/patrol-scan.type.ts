

export type ScanValidationStatus = 'pending' | 'validated' | 'rejected';
export type ScanSource = 'online' | 'offline_sync';

export interface PatrolScanItem {
    id: number;
    sync_uuid: string;
    patrol_run_id: number;
    run_point_id: number | null;
    qr_point_id: number | null;
    guard_id: number;
    guard_name: string;
    device_id: number | null;
    company_id?: number; // solo viene en list/show/review (no en store)
    policy_id?: number; // solo viene en list/show/review (no en store)
    point_name?: string | null; // solo viene en list/show/review
    point_code?: string | null; // solo viene en list/show/review
    client_scanned_at: string | null; // ISO 8601
    received_at: string | null;
    validated_at: string | null;
    planned_end_at?: string | null; // solo viene en list/show/review
    ip_address: string | null;
    latitude: number | string | null; // Laravel puede devolver decimales como string
    longitude: number | string | null;
    source: ScanSource;
    validation_status: ScanValidationStatus;
    validation_reason: string | null;
    metadata: Record<string, unknown> | null;
    created_at: string | null;
    updated_at: string | null;
}

export interface PatrolScanFilters {
    patrol_run_id?: number;
    guard_id?: number;
    validation_status?: ScanValidationStatus;
    source?: ScanSource;
    date_from?: string; // "YYYY-MM-DD"
    date_to?: string; // "YYYY-MM-DD" (incluye todo el día)
    per_page?: number; // 1 - 100 (default 20)
    page?: number;
}

export interface PatrolScanCreatePayload {
    sync_uuid: string; // UUID generado en el cliente (idempotencia)
    patrol_run_id: number;
    qr_token: string; // token impreso en el QR (max 255)
    client_scanned_at?: string | null; // ISO con zona; si no, el back usa now()
    latitude?: number | null; // -90 a 90
    longitude?: number | null; // -180 a 180
    device_id?: number | null;
    source?: ScanSource; // default 'online'
    metadata?: Record<string, unknown> | null;
}

export interface PatrolScanReviewPayload {
    decision: 'validated' | 'rejected';
    reason?: string | null; // obligatorio si decision = 'rejected' (max 255)
}

export interface PatrolScanResponse {
    data: PatrolScanItem;
}

export interface PatrolScanCreateResponse extends PatrolScanResponse {
    duplicate?: true; // presente si el sync_uuid ya existía (200 en vez de 201)
}