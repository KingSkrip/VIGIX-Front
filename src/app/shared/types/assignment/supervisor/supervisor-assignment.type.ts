import { ConfirmVariant } from "app/shared/components/common/confirm/userconfirmmodal";

export interface SupervisorAssignmentItem {
  id: number;
  supervisor: { id: number; name: string };
  guard: { id: number; name: string };
  shift: { id: number; name: string; code: string } | null;
  company: { id: number; name: string | null };
  valid_from: string; // "YYYY-MM-DD"
  valid_until: string | null;
  is_active: boolean;
  created_at: string | null;
  updated_at: string | null;
}

export interface SupervisorAssignmentFilters {
  company_id?: number; // solo superadmin global
  supervisor_id?: number;
  guard_id?: number;
  is_active?: boolean;
  per_page?: number; // 5 - 100
  page?: number;
}

export interface SupervisorAssignmentCreatePayload {
  company_id?: number | null; // obligatorio solo para superadmin global
  supervisor_id: number; // rol supervisor o jefe, distinto de guard_id
  guard_id: number;
  shift_id?: number | null;
  valid_from: string; // "YYYY-MM-DD"
  valid_until?: string | null; // >= valid_from
}

/** supervisor_id, guard_id y company_id no se pueden editar */
export interface SupervisorAssignmentUpdatePayload {
  shift_id?: number | null;
  valid_from?: string;
  valid_until?: string | null;
  is_active?: boolean;
}

export interface SupervisorAssignmentResponse {
  message?: string;
  data: SupervisorAssignmentItem;
}


// ---------- Tipos locales (si prefieres, muévelos al archivo de tipos) ----------
interface ConfirmState {
    title: string;
    message: string;
    confirmText: string;
    variant: ConfirmVariant;
    run: () => void;
}

interface AssignmentForm {
    company_id: number | null;
    user_id: number | null; // supervisor
    shift_id: number | null;
    valid_from: string; // "YYYY-MM-DD"
    valid_until: string; // "" = sin fecha fin
    is_active: boolean;
}

interface Option {
    id: number;
    label: string;
}

const EMPTY_FORM: AssignmentForm = {
    company_id: null,
    user_id: null,
    shift_id: null,
    valid_from: '',
    valid_until: '',
    is_active: true,
};