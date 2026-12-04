import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { APP_CONFIG } from 'app/core/config/app-config';
import { Paginated } from 'app/shared/types/common/common.types';
import { PatrolRunCreatePayload, PatrolRunDetailResponse, PatrolRunFilters, PatrolRunItem } from 'app/shared/types/patrol/runs/patrol-run.type';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class PatrolRunService {
    private _http = inject(HttpClient);
    private base = `${APP_CONFIG.apiUrl}admin/patrol-runs`;

    /** GET /admin/patrol-runs */
    list(filters: PatrolRunFilters = {}): Observable<Paginated<PatrolRunItem>> {
        let params = new HttpParams();

        Object.entries(filters).forEach(([key, value]) => {
            if (value !== undefined && value !== null && value !== '') {
                params = params.set(key, String(value));
            }
        });

        return this._http.get<Paginated<PatrolRunItem>>(this.base, { params });
    }

    /** GET /admin/patrol-runs/{id} */
    get(id: number): Observable<PatrolRunDetailResponse> {
        return this._http.get<PatrolRunDetailResponse>(`${this.base}/${id}`);
    }

    /** POST /admin/patrol-runs → asigna una programación a un guardia (201) */
    assign(payload: PatrolRunCreatePayload): Observable<PatrolRunDetailResponse> {
        return this._http.post<PatrolRunDetailResponse>(this.base, payload);
    }

    /** POST /admin/patrol-runs/{id}/start → solo el guardia dueño */
    start(id: number): Observable<PatrolRunDetailResponse> {
        return this._http.post<PatrolRunDetailResponse>(`${this.base}/${id}/start`, {});
    }

    /** POST /admin/patrol-runs/{id}/finish → solo el guardia dueño */
    finish(id: number, completion_notes?: string): Observable<PatrolRunDetailResponse> {
        return this._http.post<PatrolRunDetailResponse>(
            `${this.base}/${id}/finish`,
            completion_notes ? { completion_notes } : {},
        );
    }

    /** POST /admin/patrol-runs/{id}/cancel → superadmin, admin, jefe */
    cancel(id: number, reason: string): Observable<PatrolRunDetailResponse> {
        return this._http.post<PatrolRunDetailResponse>(`${this.base}/${id}/cancel`, { reason });
    }
}