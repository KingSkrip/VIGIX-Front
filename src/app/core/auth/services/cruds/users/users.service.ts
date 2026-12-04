import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { APP_CONFIG } from 'app/core/config/app-config';
import { Paginated } from 'app/shared/types/common/common.types';
import { AdminUser, AdminUserDetail, UserCatalogs, UserFilters, UserPayload } from 'app/shared/types/Admin/Users/Users.types';

@Injectable({ providedIn: 'root' })
export class Userservice {
    private _http = inject(HttpClient);
    private _base = `${APP_CONFIG.apiUrl}admin/users`;

    list(filters: UserFilters = {}): Observable<Paginated<AdminUser>> {
        let params = new HttpParams();
        Object.entries(filters).forEach(([k, v]) => {
            if (v !== null && v !== undefined && v !== '') {
                params = params.set(k, String(v));
            }
        });
        return this._http.get<Paginated<AdminUser>>(this._base, { params });
    }

    catalogs(): Observable<UserCatalogs> {
        return this._http
            .get<{ data: UserCatalogs }>(`${this._base}/catalogs`)
            .pipe(map((r) => r.data));
    }

    get(id: number): Observable<AdminUserDetail> {
        return this._http
            .get<{ data: AdminUserDetail }>(`${this._base}/${id}`)
            .pipe(map((r) => r.data));
    }

    /** Devuelve el usuario y la contraseña temporal (solo se entrega una vez). */
    create(payload: UserPayload): Observable<{ user: AdminUser; temporaryPassword: string }> {
        return this._http
            .post<{ data: AdminUser; temporary_password: string }>(this._base, payload)
            .pipe(map((r) => ({ user: r.data, temporaryPassword: r.temporary_password })));
    }

    update(id: number, payload: UserPayload): Observable<AdminUser> {
        return this._http
            .put<{ data: AdminUser }>(`${this._base}/${id}`, payload)
            .pipe(map((r) => r.data));
    }

    updateStatus(id: number, isActive: boolean): Observable<AdminUser> {
        return this._http
            .patch<{ data: AdminUser }>(`${this._base}/${id}/status`, { is_active: isActive })
            .pipe(map((r) => r.data));
    }
}