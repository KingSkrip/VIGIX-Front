import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { APP_CONFIG } from 'app/core/config/app-config';
import { Paginated } from 'app/shared/types/common/common.types';
import { PatrolScanCreatePayload, PatrolScanCreateResponse, PatrolScanFilters, PatrolScanItem, PatrolScanResponse, PatrolScanReviewPayload } from 'app/shared/types/patrol/scans/patrol-scan.type';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class PatrolScanService {
    private _http = inject(HttpClient);
    private base = `${APP_CONFIG.apiUrl}admin/patrol-scans`;

    /** GET /admin/patrol-scans → superadmin, admin, jefe, supervisor */
    list(filters: PatrolScanFilters = {}): Observable<Paginated<PatrolScanItem>> {
        let params = new HttpParams();

        Object.entries(filters).forEach(([key, value]) => {
            if (value !== undefined && value !== null && value !== '') {
                params = params.set(key, String(value));
            }
        });

        return this._http.get<Paginated<PatrolScanItem>>(this.base, { params });
    }

    /** GET /admin/patrol-scans/{id} */
    get(id: number): Observable<PatrolScanResponse> {
        return this._http.get<PatrolScanResponse>(`${this.base}/${id}`);
    }

    /** POST /admin/patrol-scans → solo guardia. Idempotente por sync_uuid */
    create(payload: PatrolScanCreatePayload): Observable<PatrolScanCreateResponse> {
        return this._http.post<PatrolScanCreateResponse>(this.base, payload);
    }

    /** POST /admin/patrol-scans/{id}/review → revisión manual de un escaneo 'pending' */
    review(id: number, payload: PatrolScanReviewPayload): Observable<PatrolScanResponse> {
        return this._http.post<PatrolScanResponse>(`${this.base}/${id}/review`, payload);
    }
}