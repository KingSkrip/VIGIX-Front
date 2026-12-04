import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { APP_CONFIG } from 'app/core/config/app-config';
import { SupervisorAssignmentCreatePayload, SupervisorAssignmentFilters, SupervisorAssignmentItem, SupervisorAssignmentResponse, SupervisorAssignmentUpdatePayload } from 'app/shared/types/assignment/supervisor/supervisor-assignment.type';
import { MessageResponse, Paginated } from 'app/shared/types/common/common.types';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class SupervisorAssignmentService {
    private _http = inject(HttpClient);
    private base = `${APP_CONFIG.apiUrl}admin/supervisor-assignments`;

    /** GET /admin/supervisor-assignments */
    list(filters: SupervisorAssignmentFilters = {}): Observable<Paginated<SupervisorAssignmentItem>> {
        let params = new HttpParams();

        Object.entries(filters).forEach(([key, value]) => {
            if (value !== undefined && value !== null && value !== '') {
                params = params.set(key, String(value));
            }
        });

        return this._http.get<Paginated<SupervisorAssignmentItem>>(this.base, { params });
    }

    /** POST /admin/supervisor-assignments */
    create(payload: SupervisorAssignmentCreatePayload): Observable<SupervisorAssignmentResponse> {
        return this._http.post<SupervisorAssignmentResponse>(this.base, payload);
    }

    /** PUT /admin/supervisor-assignments/{id} */
    update(
        id: number,
        payload: SupervisorAssignmentUpdatePayload,
    ): Observable<SupervisorAssignmentResponse> {
        return this._http.put<SupervisorAssignmentResponse>(`${this.base}/${id}`, payload);
    }

    /** DELETE /admin/supervisor-assignments/{id} → finaliza la asignación (no la borra) */
    end(id: number): Observable<MessageResponse> {
        return this._http.delete<MessageResponse>(`${this.base}/${id}`);
    }
}