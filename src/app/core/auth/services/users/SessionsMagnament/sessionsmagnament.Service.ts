import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { APP_CONFIG } from 'app/core/config/app-config';
import { Paginated } from 'app/shared/types/common/common.types';
import { RevokeResponse, SessionFilters, SessionItem } from 'app/shared/types/users/sessionsmagnament/sessionmagnament.type';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class SessionMagnamentService {
  private _http = inject(HttpClient);
  private apiUrl = APP_CONFIG.apiUrl;
  private base = `${this.apiUrl}admin/sessions`;

  /** GET /admin/sessions */
  list(filters: SessionFilters = {}): Observable<Paginated<SessionItem>> {
    let params = new HttpParams();

    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        params = params.set(key, String(value));
      }
    });

    return this._http.get<Paginated<SessionItem>>(this.base, { params });
  }

  /** POST /admin/sessions/{id}/revoke */
  revoke(id: number, reason?: string): Observable<RevokeResponse> {
    return this._http.post<RevokeResponse>(
      `${this.base}/${id}/revoke`,
      reason ? { reason } : {},
    );
  }
}