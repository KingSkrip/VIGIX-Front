import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { APP_CONFIG } from 'app/core/config/app-config';
import { Paginated } from 'app/shared/types/common/common.types';
import {
  AuditFiltersResponse,
  AuditLogFilters,
  AuditLogItem,
  AuditLogResponse,
  LoginAttemptFilters,
  LoginAttemptItem,
} from 'app/shared/types/audit/audit.type';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class AuditService {
  private _http = inject(HttpClient);
  private apiUrl = APP_CONFIG.apiUrl;

  /** GET /admin/audit-logs */
  list(filters: AuditLogFilters = {}): Observable<Paginated<AuditLogItem>> {
    return this._http.get<Paginated<AuditLogItem>>(`${this.apiUrl}admin/audit-logs`, {
      params: this.toParams(filters),
    });
  }

  /** GET /admin/audit-logs/filters → módulos y eventos disponibles para los selects */
  filters(): Observable<AuditFiltersResponse> {
    return this._http.get<AuditFiltersResponse>(`${this.apiUrl}admin/audit-logs/filters`);
  }

  /** GET /admin/audit-logs/{id} */
  get(id: number): Observable<AuditLogResponse> {
    return this._http.get<AuditLogResponse>(`${this.apiUrl}admin/audit-logs/${id}`);
  }

  /** GET /admin/login-attempts */
  loginAttempts(filters: LoginAttemptFilters = {}): Observable<Paginated<LoginAttemptItem>> {
    return this._http.get<Paginated<LoginAttemptItem>>(`${this.apiUrl}admin/login-attempts`, {
      params: this.toParams(filters),
    });
  }

  private toParams(filters: object): HttpParams {
    let params = new HttpParams();

    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        params = params.set(key, String(value));
      }
    });

    return params;
  }
}