import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { APP_CONFIG } from 'app/core/config/app-config';
import { GuardAssignmentCreatePayload, GuardAssignmentFilters, GuardAssignmentItem, GuardAssignmentResponse, GuardAssignmentUpdatePayload } from 'app/shared/types/assignment/guard/guard-assignment.type';
import { MessageResponse, Paginated } from 'app/shared/types/common/common.types';
import { Observable } from 'rxjs';


@Injectable({ providedIn: 'root' })
export class GuardAssignmentService {
  private _http = inject(HttpClient);
  private base = `${APP_CONFIG.apiUrl}admin/assignments`;

  /** GET /admin/assignments */
  list(filters: GuardAssignmentFilters = {}): Observable<Paginated<GuardAssignmentItem>> {
    let params = new HttpParams();

    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        params = params.set(key, String(value));
      }
    });

    return this._http.get<Paginated<GuardAssignmentItem>>(this.base, { params });
  }

  /** POST /admin/assignments */
  create(payload: GuardAssignmentCreatePayload): Observable<GuardAssignmentResponse> {
    return this._http.post<GuardAssignmentResponse>(this.base, payload);
  }

  /** PUT /admin/assignments/{id} */
  update(id: number, payload: GuardAssignmentUpdatePayload): Observable<GuardAssignmentResponse> {
    return this._http.put<GuardAssignmentResponse>(`${this.base}/${id}`, payload);
  }

  /** DELETE /admin/assignments/{id} → finaliza la asignación (no la borra) */
  end(id: number): Observable<MessageResponse> {
    return this._http.delete<MessageResponse>(`${this.base}/${id}`);
  }
}