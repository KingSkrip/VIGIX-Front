import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { APP_CONFIG } from 'app/core/config/app-config';
import { Paginated } from 'app/shared/types/common/common.types';
import { PatrolScheduleDetailResponse, PatrolScheduleFilters, PatrolScheduleGeneratePayload, PatrolScheduleGenerateResponse, PatrolScheduleItem, PatrolScheduleResponse, PatrolScheduleUpdatePayload } from 'app/shared/types/patrol/schedules/patrol-schedule.type';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class PatrolScheduleService {
    private _http = inject(HttpClient);
    private base = `${APP_CONFIG.apiUrl}admin/patrol-schedules`;

    /** GET /admin/patrol-schedules */
    list(filters: PatrolScheduleFilters = {}): Observable<Paginated<PatrolScheduleItem>> {
        let params = new HttpParams();

        Object.entries(filters).forEach(([key, value]) => {
            if (value !== undefined && value !== null && value !== '') {
                params = params.set(key, String(value));
            }
        });

        return this._http.get<Paginated<PatrolScheduleItem>>(this.base, { params });
    }

    /** GET /admin/patrol-schedules/{id} */
    get(id: number): Observable<PatrolScheduleDetailResponse> {
        return this._http.get<PatrolScheduleDetailResponse>(`${this.base}/${id}`);
    }

    /** POST /admin/patrol-schedules/generate */
    generate(payload: PatrolScheduleGeneratePayload): Observable<PatrolScheduleGenerateResponse> {
        return this._http.post<PatrolScheduleGenerateResponse>(`${this.base}/generate`, payload);
    }

    /** PUT /admin/patrol-schedules/{id} */
    update(id: number, payload: PatrolScheduleUpdatePayload): Observable<PatrolScheduleResponse> {
        return this._http.put<PatrolScheduleResponse>(`${this.base}/${id}`, payload);
    }

    /** POST /admin/patrol-schedules/{id}/cancel */
    cancel(id: number, reason?: string): Observable<PatrolScheduleResponse> {
        return this._http.post<PatrolScheduleResponse>(
            `${this.base}/${id}/cancel`,
            reason ? { reason } : {},
        );
    }
}