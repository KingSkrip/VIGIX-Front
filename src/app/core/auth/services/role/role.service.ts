import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { APP_CONFIG } from '../../../config/app-config';
import { ApiData, ApiResponse } from 'app/shared/types/common/common.types';

// --------------------------------------------------
// TYPES
// --------------------------------------------------

export interface Role {
    id: number;
    name: string;
    slug: string;
    description: string | null;
    is_active: boolean;
    /** Roles base (superadmin, admin, jefe, supervisor, guard): no se borran ni renombran. */
    is_system: boolean;
    permissions_count: number;
    users_count: number;
}

export interface RolePermission {
    id: number;
    name: string;
    slug: string;
    module: string;
}

export interface RoleDetail extends Role {
    permission_ids: number[];
    permissions: RolePermission[];
}

export interface RolePayload {
    name: string;
    description?: string | null;
    is_active?: boolean;
}

export interface PermissionItem {
    id: number;
    name: string;
    slug: string;
    description: string | null;
}

export interface PermissionModule {
    module: string;
    /** true = solo el superadmin puede tenerlos (companies, roles, permissions). */
    reserved: boolean;
    permissions: PermissionItem[];
}

@Injectable({ providedIn: 'root' })
export class RoleService {
    private _http = inject(HttpClient);
    private url = `${APP_CONFIG.apiUrl}admin`;

    // --------------------------------------------------
    // READ (solo superadmin)
    // --------------------------------------------------

    list(): Observable<Role[]> {
        return this._http
            .get<ApiData<Role[]>>(`${this.url}/roles`)
            .pipe(map((r) => r.data));
    }

    get(id: number): Observable<RoleDetail> {
        return this._http
            .get<ApiData<RoleDetail>>(`${this.url}/roles/${id}`)
            .pipe(map((r) => r.data));
    }

    /** Catálogo de permisos agrupado por módulo, para la matriz de checkboxes. */
    permissions(): Observable<PermissionModule[]> {
        return this._http
            .get<ApiData<PermissionModule[]>>(`${this.url}/permissions`)
            .pipe(map((r) => r.data));
    }

    // --------------------------------------------------
    // WRITE
    // --------------------------------------------------

    create(payload: RolePayload): Observable<ApiResponse<RoleDetail>> {
        return this._http.post<ApiResponse<RoleDetail>>(`${this.url}/roles`, payload);
    }

    /** En roles del sistema solo se puede cambiar la descripción. */
    update(id: number, payload: Partial<RolePayload>): Observable<ApiResponse<RoleDetail>> {
        return this._http.put<ApiResponse<RoleDetail>>(`${this.url}/roles/${id}`, payload);
    }

    /** Solo roles propios y sin usuarios asignados. */
    delete(id: number): Observable<{ message: string }> {
        return this._http.delete<{ message: string }>(`${this.url}/roles/${id}`);
    }

    /** Reemplaza el conjunto completo de permisos del rol. */
    syncPermissions(id: number, permissionIds: number[]): Observable<ApiResponse<RoleDetail>> {
        return this._http.put<ApiResponse<RoleDetail>>(
            `${this.url}/roles/${id}/permissions`,
            { permission_ids: permissionIds },
        );
    }
}