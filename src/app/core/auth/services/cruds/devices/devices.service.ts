import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { APP_CONFIG } from 'app/core/config/app-config';
import { Paginated } from 'app/shared/types/common/common.types';
import { Device, DeviceDetail, DeviceFilters, DeviceSummary } from 'app/shared/types/Admin/Devices/Devices.types';


@Injectable({ providedIn: 'root' })
export class Devicesservice {
    private _http = inject(HttpClient);
    private _base = `${APP_CONFIG.apiUrl}admin/devices`;

    list(filters: DeviceFilters = {}): Observable<Paginated<Device>> {
        return this._http.get<Paginated<Device>>(this._base, {
            params: this._params(filters),
        });
    }

    summary(): Observable<DeviceSummary> {
        return this._http
            .get<{ data: DeviceSummary }>(`${this._base}/summary`)
            .pipe(map((r) => r.data));
    }

    get(id: number): Observable<DeviceDetail> {
        return this._http
            .get<{ data: DeviceDetail }>(`${this._base}/${id}`)
            .pipe(map((r) => r.data));
    }

    approve(id: number): Observable<Device> {
        return this._http
            .post<{ data: Device }>(`${this._base}/${id}/approve`, {})
            .pipe(map((r) => r.data));
    }

    reject(id: number, reason?: string): Observable<Device> {
        return this._http
            .post<{ data: Device }>(`${this._base}/${id}/reject`, { reason: reason || null })
            .pipe(map((r) => r.data));
    }

    revoke(id: number, reason?: string): Observable<Device> {
        return this._http
            .post<{ data: Device }>(`${this._base}/${id}/revoke`, { reason: reason || null })
            .pipe(map((r) => r.data));
    }

    private _params(filters: DeviceFilters): HttpParams {
        let params = new HttpParams();
        Object.entries(filters).forEach(([k, v]) => {
            if (v !== null && v !== undefined && v !== '') {
                params = params.set(k, String(v));
            }
        });
        return params;
    }
}