import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { APP_CONFIG } from 'app/core/config/app-config';
import { MessageResponse, Paginated } from 'app/shared/types/common/common.types';
import { PatrolPolicyCreatePayload, PatrolPolicyFilters, PatrolPolicyItem, PatrolPolicyResponse, PatrolPolicyUpdatePayload } from 'app/shared/types/patrol/policy/patrol-policy.type';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class PatrolPolicyService {
    private _http = inject(HttpClient);
    private base = `${APP_CONFIG.apiUrl}admin/patrol-policies`;

    /** GET /admin/patrol-policies */
    list(filters: PatrolPolicyFilters = {}): Observable<Paginated<PatrolPolicyItem>> {
        let params = new HttpParams();

        Object.entries(filters).forEach(([key, value]) => {
            if (value !== undefined && value !== null && value !== '') {
                params = params.set(key, String(value));
            }
        });

        return this._http.get<Paginated<PatrolPolicyItem>>(this.base, { params });
    }

    /** GET /admin/patrol-policies/{id} */
    get(id: number): Observable<PatrolPolicyResponse> {
        return this._http.get<PatrolPolicyResponse>(`${this.base}/${id}`);
    }

    /** POST /admin/patrol-policies */
    create(payload: PatrolPolicyCreatePayload): Observable<PatrolPolicyResponse> {
        return this._http.post<PatrolPolicyResponse>(this.base, payload);
    }

    /** PUT /admin/patrol-policies/{id} */
    update(id: number, payload: PatrolPolicyUpdatePayload): Observable<PatrolPolicyResponse> {
        return this._http.put<PatrolPolicyResponse>(`${this.base}/${id}`, payload);
    }

    /** PATCH /admin/patrol-policies/{id}/status */
    updateStatus(id: number, is_active: boolean): Observable<PatrolPolicyResponse> {
        return this._http.patch<PatrolPolicyResponse>(`${this.base}/${id}/status`, { is_active });
    }

    /** DELETE /admin/patrol-policies/{id} */
    delete(id: number): Observable<MessageResponse> {
        return this._http.delete<MessageResponse>(`${this.base}/${id}`);
    }
}