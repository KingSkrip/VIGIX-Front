import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { APP_CONFIG } from 'app/core/config/app-config';
import { buildParams, MessageResponse, Paginated } from 'app/shared/types/common/common.types';
import { ShiftCreatePayload, ShiftFilters, ShiftItem, ShiftResponse, ShiftUpdatePayload } from 'app/shared/types/shifts/shifts.type';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class ShiftManagementService {
    private _http = inject(HttpClient);
    private base = `${APP_CONFIG.apiUrl}admin/shifts`;

    /** GET /admin/shifts */
    list(filters: ShiftFilters = {}): Observable<Paginated<ShiftItem>> {
        return this._http.get<Paginated<ShiftItem>>(this.base, { params: buildParams(filters) });
    }

    /** GET /admin/shifts/{id} */
    get(id: number): Observable<ShiftResponse> {
        return this._http.get<ShiftResponse>(`${this.base}/${id}`);
    }

    /** POST /admin/shifts */
    create(payload: ShiftCreatePayload): Observable<ShiftResponse> {
        return this._http.post<ShiftResponse>(this.base, payload);
    }

    /** PUT /admin/shifts/{id} */
    update(id: number, payload: ShiftUpdatePayload): Observable<ShiftResponse> {
        return this._http.put<ShiftResponse>(`${this.base}/${id}`, payload);
    }

    /** PATCH /admin/shifts/{id}/status */
    updateStatus(id: number, is_active: boolean): Observable<ShiftResponse> {
        return this._http.patch<ShiftResponse>(`${this.base}/${id}/status`, { is_active });
    }

    /** DELETE /admin/shifts/{id} */
    delete(id: number): Observable<MessageResponse> {
        return this._http.delete<MessageResponse>(`${this.base}/${id}`);
    }
}