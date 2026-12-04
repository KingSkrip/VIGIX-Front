import { ConfirmVariant } from "app/shared/components/common/confirm/userconfirmmodal";

export interface GuardAssignmentItem {
    id: number;
    guard: { id: number; name: string; employee_number: string | null };
    shift: { id: number; name: string; code: string };
    company: { id: number; name: string | null };
    valid_from: string; // "YYYY-MM-DD"
    valid_until: string | null;
    is_active: boolean;
    created_at: string | null;
    updated_at: string | null;
}

export interface GuardAssignmentFilters {
    company_id?: number; // solo superadmin global
    user_id?: number;
    shift_id?: number;
    is_active?: boolean;
    per_page?: number; // 5 - 100
    page?: number;
}

export interface GuardAssignmentCreatePayload {
    company_id?: number | null; // obligatorio solo para superadmin global
    user_id: number;
    shift_id: number;
    valid_from: string; // "YYYY-MM-DD"
    valid_until?: string | null; // >= valid_from
}

/** user_id y company_id no se pueden editar */
export interface GuardAssignmentUpdatePayload {
    shift_id?: number;
    valid_from?: string;
    valid_until?: string | null;
    is_active?: boolean;
}

export interface GuardAssignmentResponse {
    message?: string;
    data: GuardAssignmentItem;
}

// ---------- Tipos locales (si prefieres, muévelos al archivo de tipos) ----------
export interface ConfirmState {
    title: string;
    message: string;
    confirmText: string;
    variant: ConfirmVariant;
    run: () => void;
}

export interface AssignmentForm {
    company_id: number | null;
    user_id: number | null;
    shift_id: number | null;
    valid_from: string; // "YYYY-MM-DD"
    valid_until: string; // "" = sin fecha fin
    is_active: boolean;
}

export interface Option {
    id: number;
    label: string;
}

export const EMPTY_FORM: AssignmentForm = {
    company_id: null,
    user_id: null,
    shift_id: null,
    valid_from: '',
    valid_until: '',
    is_active: true,
};