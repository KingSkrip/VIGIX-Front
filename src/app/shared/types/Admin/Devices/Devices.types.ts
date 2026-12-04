import { ConfirmVariant } from "app/shared/components/common/confirm/userconfirmmodal";

export type DeviceStatus = 'pending' | 'approved' | 'rejected' | 'revoked';

export interface DeviceOwner {
    id: number;
    name: string;
    email: string;
    is_active: boolean;
    company_id: number | null;
    company_name: string | null;
}

export interface Device {
    id: number;
    uuid: string;
    name: string | null;
    brand: string | null;
    model: string | null;
    device_type: string | null;
    operating_system: string | null;
    os_version: string | null;
    browser: string | null;
    browser_version: string | null;
    app_version: string | null;
    platform: string | null;
    last_ip: string | null;
    registration_ip: string | null;
    status: DeviceStatus;
    last_seen_at: string | null;
    approved_at: string | null;
    revoked_at: string | null;
    created_at: string | null;
    owner: DeviceOwner;
    approved_by: { id: number; name: string } | null;
}

export interface DeviceCredential {
    id: number;
    name: string | null;
    aaguid: string | null;
    transports: string[];
    sign_count: number;
    is_active: boolean;
    last_used_at: string | null;
    created_at: string | null;
}

export interface LoginAttempt {
    id: number;
    method: string;
    successful: boolean;
    failure_reason: string | null;
    ip_address: string | null;
    attempted_at: string | null;
}

export interface DeviceDetail extends Device {
    metadata: Record<string, any> | null;
    credentials: DeviceCredential[];
    recent_attempts: LoginAttempt[];
}

export type DeviceSummary = Record<DeviceStatus, number>;

export interface DeviceFilters {
    status?: DeviceStatus | null;
    user_id?: number | null;
    company_id?: number | null;
    search?: string;
    page?: number;
    per_page?: number;
}

export type Tab = DeviceStatus | 'all';

export interface DeviceDetailActionEvent {
    action: 'approve' | 'reject' | 'revoke';
    device: Device;
    message?: string;
}


export type BulkAction = 'approve' | 'reject' | 'revoke';

