import { HttpClient, HttpParams, HttpResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { APP_CONFIG } from 'app/core/config/app-config';
import { Paginated } from 'app/shared/types/common/common.types';
import { ReportCreatePayload, ReportDeliveriesResponse, ReportDeliverPayload, ReportFilters, ReportItem, ReportResponse } from 'app/shared/types/report/report.type';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class ReportService {
    private _http = inject(HttpClient);
    private base = `${APP_CONFIG.apiUrl}admin/reports`;

    /** GET /admin/reports */
    list(filters: ReportFilters = {}): Observable<Paginated<ReportItem>> {
        let params = new HttpParams();

        Object.entries(filters).forEach(([key, value]) => {
            if (value !== undefined && value !== null && value !== '') {
                params = params.set(key, String(value));
            }
        });

        return this._http.get<Paginated<ReportItem>>(this.base, { params });
    }

    /** GET /admin/reports/{id} */
    get(id: number): Observable<ReportResponse> {
        return this._http.get<ReportResponse>(`${this.base}/${id}`);
    }

    /** POST /admin/reports */
    create(payload: ReportCreatePayload): Observable<ReportResponse> {
        return this._http.post<ReportResponse>(this.base, payload);
    }

    /**
     * GET /admin/reports/{id}/download
     * Se asume archivo binario. Devuelve la respuesta completa para poder leer
     * Content-Disposition (nombre del archivo) y Content-Type.
     */
    download(id: number): Observable<HttpResponse<Blob>> {
        return this._http.get(`${this.base}/${id}/download`, {
            responseType: 'blob',
            observe: 'response',
        });
    }

    /** GET /admin/reports/{id}/deliveries */
    deliveries(id: number): Observable<ReportDeliveriesResponse> {
        return this._http.get<ReportDeliveriesResponse>(`${this.base}/${id}/deliveries`);
    }

    /** POST /admin/reports/{id}/deliver */
    deliver(id: number, payload: ReportDeliverPayload): Observable<ReportDeliveriesResponse> {
        return this._http.post<ReportDeliveriesResponse>(`${this.base}/${id}/deliver`, payload);
    }
}