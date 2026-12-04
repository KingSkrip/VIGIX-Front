import { DatePipe } from '@angular/common';
import {
    ChangeDetectionStrategy,
    Component,
    computed,
    DestroyRef,
    inject,
    OnInit,
    signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { SessionMagnamentService } from 'app/core/auth/services/users/SessionsMagnament/sessionsmagnament.Service';

import { apiError } from 'app/shared/Utils/http-error';
import { Paginated } from 'app/shared/types/common/common.types';
import {
    SessionFilters,
    SessionItem,
    SessionStatus,
} from 'app/shared/types/users/sessionsmagnament/sessionmagnament.type';

type StatusFilter = SessionStatus | '';

@Component({
    selector: 'users-sessions-gest',
    standalone: true,
    imports: [DatePipe, FormsModule, MatIconModule],
    templateUrl: './users-sessions.html',
    styleUrl: './users-sessions.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: {
        '(document:keydown.escape)': 'onEsc()',
    },
})
export class UsersSessionsComponent implements OnInit {
    private readonly _service = inject(SessionMagnamentService);
    private readonly _destroyRef = inject(DestroyRef);
    private _searchTimer: ReturnType<typeof setTimeout> | null = null;
    private _toastTimer: ReturnType<typeof setTimeout> | null = null;

    readonly statusOptions: { value: StatusFilter; label: string; icon: string }[] = [
        { value: '', label: 'Todas', icon: 'heroicons_outline:computer-desktop' },
        { value: 'active', label: 'Activas', icon: 'heroicons_outline:check-circle' },
        { value: 'expired', label: 'Expiradas', icon: 'heroicons_outline:clock' },
        { value: 'closed', label: 'Cerradas', icon: 'heroicons_outline:lock-closed' },
        { value: 'revoked', label: 'Revocadas', icon: 'heroicons_outline:no-symbol' },
    ];

    readonly perPageOptions = [10, 15, 25, 50, 100];

    // ---- Estado de la lista ----
    readonly sessions = signal<SessionItem[]>([]);
    readonly loading = signal(false);
    readonly error = signal<string | null>(null);
    // ---- Filtros / paginación ----
    readonly search = signal('');
    readonly status = signal<StatusFilter>('');
    readonly perPage = signal(15);
    readonly page = signal(1);
    readonly lastPage = signal(1);
    readonly total = signal(0);
    readonly hasPrev = computed(() => this.page() > 1);
    readonly hasNext = computed(() => this.page() < this.lastPage());
    readonly isEmpty = computed(() => !this.loading() && this.sessions().length === 0);
    // ---- Revocar ----
    readonly revokeTarget = signal<SessionItem | null>(null);
    readonly revokeReason = signal('');
    readonly revoking = signal(false);
    // ---- Detalle ----
    readonly detailId = signal<number | null>(null);
    readonly detail = computed(() => {
        const id = this.detailId();
        return id === null ? null : (this.sessions().find((s) => s.id === id) ?? null);
    });

    // ---- Toast ----
    readonly toast = signal<{ type: 'success' | 'error'; text: string } | null>(null);

    ngOnInit(): void {
        this.load();
    }

    // =====================================================================
    // Carga
    // =====================================================================

    load(): void {
        this.loading.set(true);
        this.error.set(null);

        const filters: SessionFilters = {
            page: this.page(),
            per_page: this.perPage(),
            search: this.search().trim() || undefined,
            status: this.status() || undefined,
        };

        this._service
            .list(filters)
            .pipe(takeUntilDestroyed(this._destroyRef))
            .subscribe({
                next: (res: Paginated<SessionItem>) => {
                    this.sessions.set(res.data);
                    this.page.set(res.current_page);
                    this.lastPage.set(res.last_page);
                    this.total.set(res.total);
                    this.loading.set(false);
                },
                error: (err) => {
                    this.error.set(apiError(err));
                    this.sessions.set([]);
                    this.loading.set(false);
                },
            });
    }

    // =====================================================================
    // Filtros
    // =====================================================================

    onSearchInput(value: string): void {
        this.search.set(value);

        if (this._searchTimer) clearTimeout(this._searchTimer);
        this._searchTimer = setTimeout(() => {
            this.page.set(1);
            this.load();
        }, 350);
    }

    onStatusChange(value: StatusFilter): void {
        this.status.set(value);
        this.page.set(1);
        this.load();
    }

    onPerPageChange(value: number | string): void {
        this.perPage.set(Number(value));
        this.page.set(1);
        this.load();
    }

    clearFilters(): void {
        this.search.set('');
        this.status.set('');
        this.page.set(1);
        this.load();
    }

    goTo(page: number): void {
        if (page < 1 || page > this.lastPage() || page === this.page()) return;
        this.page.set(page);
        this.load();
    }

    prev(): void {
        this.goTo(this.page() - 1);
    }

    next(): void {
        this.goTo(this.page() + 1);
    }

    // =====================================================================
    // Revocar sesión
    // =====================================================================

    canRevoke(s: SessionItem): boolean {
        return s.status === 'active';
    }

    askRevoke(s: SessionItem): void {
        if (!this.canRevoke(s)) return;
        this.revokeReason.set('');
        this.revokeTarget.set(s);
    }

    cancelRevoke(): void {
        if (this.revoking()) return;
        this.revokeTarget.set(null);
        this.revokeReason.set('');
    }

    confirmRevoke(): void {
        const target = this.revokeTarget();
        if (!target || this.revoking()) return;

        this.revoking.set(true);

        this._service
            .revoke(target.id, this.revokeReason().trim() || undefined)
            .pipe(takeUntilDestroyed(this._destroyRef))
            .subscribe({
                next: (res) => {
                    // Reemplaza la fila con la sesión actualizada
                    this.sessions.update((list) =>
                        list.map((s) => (s.id === res.data.id ? res.data : s)),
                    );
                    this.revoking.set(false);
                    this.revokeTarget.set(null);
                    this.revokeReason.set('');
                    this.showToast('success', res.message);
                },
                error: (err) => {
                    this.revoking.set(false);
                    this.showToast('error', apiError(err));
                },
            });
    }

    // =====================================================================
    // Helpers de UI
    // =====================================================================

    statusLabel(status: SessionStatus): string {
        return (
            {
                active: 'Activa',
                expired: 'Expirada',
                closed: 'Cerrada',
                revoked: 'Revocada',
            } as Record<SessionStatus, string>
        )[status];
    }

    statusClass(status: SessionStatus): string {
        return `badge badge--${status}`;
    }

    trackById(_: number, s: SessionItem): number {
        return s.id;
    }

    onEsc(): void {
        if (this.revokeTarget()) this.cancelRevoke();
        else if (this.detailId() !== null) this.closeDetail();
    }

    private showToast(type: 'success' | 'error', text: string): void {
        this.toast.set({ type, text });

        if (this._toastTimer) clearTimeout(this._toastTimer);
        this._toastTimer = setTimeout(() => this.toast.set(null), 4000);
    }
    openDetail(s: SessionItem): void {
        this.detailId.set(s.id);
    }

    closeDetail(): void {
        this.detailId.set(null);
    }

}