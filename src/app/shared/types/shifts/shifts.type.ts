import { ConfirmVariant } from "app/shared/components/common/confirm/userconfirmmodal";

export interface ShiftItem {
    id: number;
    name: string;
    code: string;
    start_time: string; // "HH:mm"
    end_time: string; // "HH:mm"
    crosses_midnight: boolean;
    is_active: boolean;
    company: { id: number; name: string | null };
    created_at: string | null;
    updated_at: string | null;
}

export interface ShiftFilters {
    company_id?: number; // solo superadmin
    is_active?: boolean;
    search?: string;
    per_page?: number; // 5 - 100
    page?: number;
}

export interface ShiftCreatePayload {
    company_id?: number | null; // el back resuelve la empresa si no eres superadmin
    name: string; // max 100
    code: string; // max 40, solo [A-Za-z0-9_-], el back lo pasa a mayúsculas
    start_time: string; // "HH:mm"
    end_time: string; // "HH:mm", distinta de start_time
    is_active?: boolean;
}

/** company_id e is_active no se pueden editar por PUT (is_active va por /status) */
export type ShiftUpdatePayload = Partial<
    Pick<ShiftCreatePayload, 'name' | 'code' | 'start_time' | 'end_time'>
>;

export interface ShiftResponse {
    message?: string;
    data: ShiftItem;
}

export interface ConfirmState {
    title: string;
    message: string;
    confirmText: string;
    variant: ConfirmVariant;
    run: () => void;
}

export interface ShiftForm {
    company_id: number | null;
    name: string;
    code: string;
    start_time: string;
    end_time: string;
    is_active: boolean;
}

export const EMPTY_FORM: ShiftForm = {
    company_id: null,
    name: '',
    code: '',
    start_time: '',
    end_time: '',
    is_active: true,
};