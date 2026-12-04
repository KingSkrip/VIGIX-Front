import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { APP_CONFIG } from 'app/core/config/app-config';
import { Paginated } from 'app/shared/types/common/common.types';
import { IncidentCreatePayload, IncidentFilters, IncidentItem, IncidentResponse, IncidentStatusPayload } from 'app/shared/types/patrol/incidents/incident.type';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class IncidentService {
    private _http = inject(HttpClient);
    private base = `${APP_CONFIG.apiUrl}admin/incidents`;

    /** GET /admin/incidents */
    list(filters: IncidentFilters = {}): Observable<Paginated<IncidentItem>> {
        let params = new HttpParams();

        Object.entries(filters).forEach(([key, value]) => {
            if (value !== undefined && value !== null && value !== '') {
                params = params.set(key, String(value));
            }
        });

        return this._http.get<Paginated<IncidentItem>>(this.base, { params });
    }

    /** GET /admin/incidents/{id} */
    get(id: number): Observable<IncidentResponse> {
        return this._http.get<IncidentResponse>(`${this.base}/${id}`);
    }

    /** POST /admin/incidents → solo guardia, sobre un recorrido suyo (201) */
    create(payload: IncidentCreatePayload): Observable<IncidentResponse> {
        return this._http.post<IncidentResponse>(this.base, payload);
    }

    /** PATCH /admin/incidents/{id}/status → superadmin, admin, jefe */
    updateStatus(id: number, payload: IncidentStatusPayload): Observable<IncidentResponse> {
        return this._http.patch<IncidentResponse>(`${this.base}/${id}/status`, payload);
    }
}