import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';

import { map, Observable } from 'rxjs';

import { APP_CONFIG } from '../../../config/app-config';
import { ApiResponse, buildParams, Paginated } from 'app/shared/types/common/common.types';
import { CompanyUser } from 'app/shared/components/modals/company/details/companydetailmodal';


// --------------------------------------------------
// TYPES
// --------------------------------------------------

export interface Company {
    id: number;
    name: string;
    slug: string;
    tax_identifier: string | null;
    address: string | null;
    timezone: string;
    is_active: boolean;
    users_count: number;
    wings_count: number;
    created_at: string | null;
    updated_at: string | null;
}

export interface CompanyFilters {
    search?: string;
    is_active?: boolean;
    page?: number;
    per_page?: number;
}

export interface CompanyPayload {
    name: string;
    tax_identifier?: string | null;
    address?: string | null;
    timezone?: string;
    is_active?: boolean;
}

export interface CompanyUsersFilters {
    search?: string;
    page?: number;
    per_page?: number;
}

export interface MoveUsersPayload {
    target_company_id: number;
    user_ids: number[];
}

export interface CompanyUsersResponse {
    data: CompanyUser[];
    current_page: number;
    last_page: number;
    total: number;
}

@Injectable({ providedIn: 'root' })
export class CompanyService {
    private _http = inject(HttpClient);
    private url = `${APP_CONFIG.apiUrl}admin/companies`;

    // --------------------------------------------------
    // READ
    // --------------------------------------------------

    /** Listado paginado. El superadmin ve todas; los demás solo la suya. */
    list(filters: CompanyFilters = {}): Observable<Paginated<Company>> {
        return this._http.get<Paginated<Company>>(this.url, {
            params: buildParams(filters),
        });
    }

    get(id: number): Observable<Company> {
        return this._http
            .get<{ data: Company }>(`${this.url}/${id}`)
            .pipe(map((r) => r.data));
    }

    // --------------------------------------------------
    // WRITE (solo superadmin)
    // --------------------------------------------------

    create(payload: CompanyPayload): Observable<ApiResponse<Company>> {
        return this._http.post<ApiResponse<Company>>(this.url, payload);
    }

    /** El slug no cambia al renombrar. */
    update(
        id: number,
        payload: Partial<Omit<CompanyPayload, 'is_active'>>,
    ): Observable<ApiResponse<Company>> {
        return this._http.put<ApiResponse<Company>>(`${this.url}/${id}`, payload);
    }

    setStatus(id: number, isActive: boolean): Observable<ApiResponse<Company>> {
        return this._http.patch<ApiResponse<Company>>(`${this.url}/${id}/status`, {
            is_active: isActive,
        });
    }

    /** Borrado lógico. Falla (422) si aún tiene usuarios o alas. */
    delete(id: number): Observable<{ message: string }> {
        return this._http.delete<{ message: string }>(`${this.url}/${id}`);
    }


    users(
        companyId: number,
        filters: CompanyUsersFilters = {},
    ): Observable<CompanyUsersResponse> {
        return this._http.get<CompanyUsersResponse>(
            `${this.url}/${companyId}/users`,
            {
                params: buildParams(filters),
            },
        );
    }

 moveUsers(
        companyId: number,
        payload: MoveUsersPayload,
    ): Observable<{ message: string; moved: number }> {
        return this._http.post<{ message: string; moved: number }>(
            `${this.url}/${companyId}/users/move`,
            payload,
        );
    }
}