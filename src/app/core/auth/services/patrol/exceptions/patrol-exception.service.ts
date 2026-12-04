import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { APP_CONFIG } from 'app/core/config/app-config';
import { Paginated } from 'app/shared/types/common/common.types';
import { PatrolExceptionCreatePayload, PatrolExceptionDecisionPayload, PatrolExceptionFilters, PatrolExceptionItem, PatrolExceptionResponse } from 'app/shared/types/patrol/exceptions/patrol-exception.type';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class PatrolExceptionService {
    private _http = inject(HttpClient);
    private base = `${APP_CONFIG.apiUrl}admin/patrol-exceptions`;

    /** GET /admin/patrol-exceptions */
    list(filters: PatrolExceptionFilters = {}): Observable<Paginated<PatrolExceptionItem>> {
        let params = new HttpParams();

        Object.entries(filters).forEach(([key, value]) => {
            if (value !== undefined && value !== null && value !== '') {
                params = params.set(key, String(value));
            }
        });

        return this._http.get<Paginated<PatrolExceptionItem>>(this.base, { params });
    }

    /** GET /admin/patrol-exceptions/{id} */
    get(id: number): Observable<PatrolExceptionResponse> {
        return this._http.get<PatrolExceptionResponse>(`${this.base}/${id}`);
    }

    /** POST /admin/patrol-exceptions */
    create(payload: PatrolExceptionCreatePayload): Observable<PatrolExceptionResponse> {
        return this._http.post<PatrolExceptionResponse>(this.base, payload);
    }

    /** PATCH /admin/patrol-exceptions/{id}/approve */
    approve(
        id: number,
        payload: PatrolExceptionDecisionPayload = {},
    ): Observable<PatrolExceptionResponse> {
        return this._http.patch<PatrolExceptionResponse>(`${this.base}/${id}/approve`, payload);
    }

    /** PATCH /admin/patrol-exceptions/{id}/reject */
    reject(
        id: number,
        payload: PatrolExceptionDecisionPayload = {},
    ): Observable<PatrolExceptionResponse> {
        return this._http.patch<PatrolExceptionResponse>(`${this.base}/${id}/reject`, payload);
    }
}