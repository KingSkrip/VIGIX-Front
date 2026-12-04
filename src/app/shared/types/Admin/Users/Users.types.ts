// ---------- Usuarios ----------

import { DeviceStatus } from "../Devices/Devices.types";

export interface UserDeviceCounts {
    approved: number;
    pending: number;
    rejected: number;
    revoked: number;
}

export interface AdminUser {
    id: number;
    employee_number: string | null;
    name: string;
    last_name: string | null;
    full_name: string;
    email: string;
    phone: string | null;
    is_active: boolean;
    must_change_password: boolean;
    last_login_at: string | null;
    created_at: string | null;
    company: { id: number; name: string } | null;
    role: { id: number; name: string; slug: string } | null;
    subrole: { id: number; name: string } | null;
    devices: UserDeviceCounts;
}

export interface UserDeviceItem {
    id: number;
    name: string | null;
    brand: string | null;
    model: string | null;
    device_type: string | null;
    operating_system: string | null;
    os_version: string | null;
    browser: string | null;
    browser_version: string | null;
    last_ip: string | null;
    status: DeviceStatus;
    last_seen_at: string | null;
    approved_at: string | null;
    revoked_at: string | null;
    created_at: string | null;
    approved_by: string | null;
}

export interface AdminUserDetail extends AdminUser {
    device_list: UserDeviceItem[];
}

export interface UserCatalogs {
    roles: { id: number; name: string; slug: string }[];
    subroles: { id: number; name: string }[];
    companies: { id: number; name: string }[];
}

export interface UserFilters {
    search?: string;
    company_id?: number | null;
    role_id?: number | null;
    status?: 'active' | 'inactive' | null;
    page?: number;
    per_page?: number;
}

export interface UserPayload {
    company_id?: number | null;
    employee_number?: string | null;
    name: string;
    last_name?: string | null;
    email: string;
    phone?: string | null;
    role_id: number;
    subrole_id?: number | null;
}