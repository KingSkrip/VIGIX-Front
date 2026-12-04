import { HttpParams } from '@angular/common/http';
import { ConfirmVariant } from 'app/shared/components/common/confirm/userconfirmmodal';

export interface Paginated<T> {
    data: T[];
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
}

/** Respuesta estándar de las escrituras: { message, data }. */
export interface ApiResponse<T> {
    message: string;
    data: T;
}

/** Respuesta de lecturas que no paginan: { data }. */
export interface ApiData<T> {
    data: T;
}

/** Error de validación (422) o de negocio que devuelve el API. */
export interface ApiError {
    message: string;
    errors?: Record<string, string[]>;
}

/**
 * Construye HttpParams omitiendo null, undefined y cadenas vacías.
 * Los booleanos se mandan como 1/0: el validador `boolean` de Laravel
 * no acepta las cadenas "true" / "false".
 */
export function buildParams(filters: object = {}): HttpParams {
    let params = new HttpParams();

    for (const [key, value] of Object.entries(filters)) {
        if (value === null || value === undefined || value === '') {
            continue;
        }

        params = params.set(key, typeof value === 'boolean' ? (value ? '1' : '0') : String(value));
    }

    return params;
}

export type StatusFilter = 'all' | 'active' | 'inactive';

export interface MessageResponse {
    message: string;
}

export interface ConfirmState {
    title: string;
    message: string;
    confirmText: string;
    variant: ConfirmVariant;
    run: () => void;
}
