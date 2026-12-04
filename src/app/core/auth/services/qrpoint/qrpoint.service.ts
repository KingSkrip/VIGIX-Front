import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { APP_CONFIG } from '../../../config/app-config';
import { ApiData, ApiResponse, buildParams, Paginated } from 'app/shared/types/common/common.types';


// --------------------------------------------------
// TYPES
// --------------------------------------------------

export interface QrPoint {
    id: number;
    name: string;
    code: string;
    description: string | null;
    sequence_number: number;
    latitude: number | null;
    longitude: number | null;
    /** Radio de la geocerca en metros. */
    geofence_radius: number | null;
    is_active: boolean;
    wing: { id: number; name: string; code: string };
    company: { id: number; name: string | null };
    created_at: string | null;
    updated_at: string | null;
}

export interface QrPointHistoryItem {
    id: number;
    action: string;
    old_values: Record<string, unknown> | null;
    new_values: Record<string, unknown> | null;
    reason: string | null;
    changed_by: string | null;
    created_at: string | null;
}

/** Detalle: incluye los últimos 20 movimientos. */
export interface QrPointDetail extends QrPoint {
    history: QrPointHistoryItem[];
}

export interface QrPointFilters {
    wing_id?: number;
    /** Solo aplica al superadmin. */
    company_id?: number;
    is_active?: boolean;
    search?: string;
    page?: number;
    per_page?: number;
}

export interface QrPointPayload {
    wing_id: number;
    name: string;
    /** Opcional: si no se manda se genera (ej. TA-QR-004). */
    code?: string;
    description?: string | null;
    /** Opcional: si no se manda toma el siguiente consecutivo del ala. */
    sequence_number?: number;
    /** latitude y longitude van juntas o ninguna. */
    latitude?: number | null;
    longitude?: number | null;
    geofence_radius?: number | null;
    is_active?: boolean;
}

export type QrPointUpdatePayload = Partial<Omit<QrPointPayload, 'is_active'>> & {
    /** Motivo del cambio; queda en el historial. */
    reason?: string | null;
};

export interface QrPointWingOption {
    id: number;
    name: string;
    code: string;
    company_id: number;
    company_name: string | null;
}

export interface QrPointCatalogs {
    wings: QrPointWingOption[];
}

/**
 * Respuesta de crear / regenerar: trae el token en claro UNA sola vez.
 * Hay que usarlo de inmediato para dibujar o descargar el QR; no se puede volver a consultar.
 */
export interface QrTokenResponse extends ApiResponse<QrPoint> {
    qr_token: string;
}

@Injectable({ providedIn: 'root' })
export class QRPointService {
    private _http = inject(HttpClient);
    private url = `${APP_CONFIG.apiUrl}admin/qr-points`;

    // --------------------------------------------------
    // READ
    // --------------------------------------------------

    /** Alas activas dentro del alcance del usuario, para el select del formulario. */
    catalogs(): Observable<QrPointCatalogs> {
        return this._http
            .get<ApiData<QrPointCatalogs>>(`${this.url}/catalogs`)
            .pipe(map((r) => r.data));
    }

    list(filters: QrPointFilters = {}): Observable<Paginated<QrPoint>> {
        return this._http.get<Paginated<QrPoint>>(this.url, {
            params: buildParams(filters),
        });
    }

    get(id: number): Observable<QrPointDetail> {
        return this._http
            .get<ApiData<QrPointDetail>>(`${this.url}/${id}`)
            .pipe(map((r) => r.data));
    }

    // --------------------------------------------------
    // WRITE
    // --------------------------------------------------

    create(payload: QrPointPayload): Observable<QrTokenResponse> {
        return this._http.post<QrTokenResponse>(this.url, payload);
    }

    update(id: number, payload: QrPointUpdatePayload): Observable<ApiResponse<QrPoint>> {
        return this._http.put<ApiResponse<QrPoint>>(`${this.url}/${id}`, payload);
    }

    setStatus(
        id: number,
        isActive: boolean,
        reason?: string,
    ): Observable<ApiResponse<QrPoint>> {
        return this._http.patch<ApiResponse<QrPoint>>(`${this.url}/${id}/status`, {
            is_active: isActive,
            reason: reason || null,
        });
    }

    /** Invalida el QR impreso anterior y devuelve el nuevo token. */
    regenerate(id: number, reason?: string): Observable<QrTokenResponse> {
        return this._http.post<QrTokenResponse>(`${this.url}/${id}/regenerate`, {
            reason: reason || null,
        });
    }

    /** Borrado lógico. */
    delete(id: number): Observable<{ message: string }> {
        return this._http.delete<{ message: string }>(`${this.url}/${id}`);
    }
}