export type ReportType =
  | 'daily_operations'
  | 'guard_compliance'
  | 'incident_summary'
  | 'company_overview'
  | 'patrol_history';

export type ReportFormat = 'pdf' | 'xlsx' | 'csv';
export type ReportStatus = 'pending' | 'processing' | 'completed' | 'failed';
export type ReportDeliveryChannel = 'email' | 'dashboard';
export type ReportDeliveryStatus = 'pending' | 'sent' | string; // el back solo escribe pending/sent; otros los pone tu mailer

export interface ReportDelivery {
  id: number;
  report_export_id: number;
  recipient_id: number;
  recipient_name: string;
  recipient_email: string;
  delivery_channel: ReportDeliveryChannel;
  status: ReportDeliveryStatus;
  delivered_at: string | null; // ISO 8601
  created_at: string | null;
  updated_at: string | null;
  [key: string]: unknown; // select l.*: puede traer más columnas
}

export interface ReportItem {
  id: number;
  report_type: ReportType;
  format: ReportFormat;
  status: ReportStatus;
  period_start: string | null; // ISO 8601 (pasa por iso())
  period_end: string | null;
  requested_by: number;
  requested_by_name: string;
  company_id: number;
  file_path: string | null;
  error_message: string | null;
  generated_at: string | null;
  created_at: string | null;
  updated_at: string | null;
  deliveries?: ReportDelivery[]; // solo en show() y en la respuesta de store()
  [key: string]: unknown; // select e.*
}

export interface ReportFilters {
  status?: ReportStatus;
  type?: ReportType; // ojo: el filtro se llama "type", la columna "report_type"
  format?: ReportFormat;
  per_page?: number; // 1 - 100 (default 15)
  page?: number;
}

export interface ReportCreatePayload {
  report_type: ReportType;
  format: ReportFormat;
  period_start: string; // "YYYY-MM-DD"
  period_end: string; // >= period_start
}

export interface ReportDeliverPayload {
  recipient_ids: number[]; // 1 - 50, sin repetidos, misma empresa del reporte
  channel: ReportDeliveryChannel;
}

/** show() y store() devuelven { data: reporte con deliveries } */
export interface ReportResponse {
  data: ReportItem;
}

/** deliveries() y deliver() devuelven { data: ReportDelivery[] } */
export interface ReportDeliveriesResponse {
  data: ReportDelivery[];
}