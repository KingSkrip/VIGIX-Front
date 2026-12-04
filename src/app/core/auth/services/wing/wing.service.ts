import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';

import { map, Observable } from 'rxjs';

import { APP_CONFIG } from '../../../config/app-config';
import { ApiResponse, buildParams, Paginated } from 'app/shared/types/common/common.types';



// --------------------------------------------------
// TYPES
// --------------------------------------------------

export interface Wing {
    id: number;
    company_id: number;
    company_name: string | null;
    name: string;
    code: string;
    description: string | null;
    location_description: string | null;
    is_active: boolean;
    qr_points_count: number;
    created_at: string | null;
    updated_at: string | null;
}

export interface WingFilters {
    /** Solo aplica al superadmin; los demás ya están acotados a su empresa. */
    company_id?: number;
    is_active?: boolean;
    search?: string;
    page?: number;
    per_page?: number;
}

export interface WingPayload {
    /** Obligatorio para el superadmin al crear; los demás lo ignoran. */
    company_id?: number;
    name: string;
    /** Letras, números, guion y guion bajo. Se guarda en mayúsculas. */
    code: string;
    description?: string | null;
    location_description?: string | null;
    is_active?: boolean;
}

/** En edición no se puede cambiar la empresa ni el estado (eso va por setStatus). */
export type WingUpdatePayload = Partial<
    Omit<WingPayload, 'company_id' | 'is_active'>
>;

@Injectable({ providedIn: 'root' })
export class WingService {
    private _http = inject(HttpClient);
    private url = `${APP_CONFIG.apiUrl}admin/wings`;

    // --------------------------------------------------
    // READ
    // --------------------------------------------------

    list(filters: WingFilters = {}): Observable<Paginated<Wing>> {
        return this._http.get<Paginated<Wing>>(this.url, {
            params: buildParams(filters),
        });
    }

    get(id: number): Observable<Wing> {
        return this._http
            .get<{ data: Wing }>(`${this.url}/${id}`)
            .pipe(map((r) => r.data));
    }

    // --------------------------------------------------
    // WRITE
    // --------------------------------------------------

    create(payload: WingPayload): Observable<ApiResponse<Wing>> {
        return this._http.post<ApiResponse<Wing>>(this.url, payload);
    }

    update(id: number, payload: WingUpdatePayload): Observable<ApiResponse<Wing>> {
        return this._http.put<ApiResponse<Wing>>(`${this.url}/${id}`, payload);
    }

    setStatus(id: number, isActive: boolean): Observable<ApiResponse<Wing>> {
        return this._http.patch<ApiResponse<Wing>>(`${this.url}/${id}/status`, {
            is_active: isActive,
        });
    }

    /** Borrado lógico. Falla (422) si el ala aún tiene puntos QR. */
    delete(id: number): Observable<{ message: string }> {
        return this._http.delete<{ message: string }>(`${this.url}/${id}`);
    }
}