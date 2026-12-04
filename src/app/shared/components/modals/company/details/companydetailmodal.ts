import { DatePipe } from '@angular/common';
import {
    ChangeDetectionStrategy,
    Component,
    computed,
    DestroyRef,
    inject,
    input,
    OnInit,
    output,
    signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { apiError } from 'app/shared/Utils/http-error';
import { Company, CompanyService } from 'app/core/auth/services/company/company.service';

export interface CompanyUser {
    id: number;
    name: string;
    email: string;
    is_active: boolean;
}

type Step = 'detail' | 'move';

@Component({
    selector: 'company-detail-modal',
    standalone: true,
    imports: [FormsModule, MatIconModule, DatePipe],
    templateUrl: './companydetailmodal.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CompanyDetailModal implements OnInit {
    private readonly _service = inject(CompanyService);
    private readonly _destroyRef = inject(DestroyRef);
    private _searchTimer: ReturnType<typeof setTimeout> | null = null;

    readonly company = input.required<Company>();
    readonly closed = output<void>();
    /** Emite cuántos usuarios se movieron, para que el padre refresque la lista. */
    readonly moved = output<number>();

    readonly step = signal<Step>('detail');

    // --------------------------------------------------
    // USUARIOS
    // --------------------------------------------------

    readonly users = signal<CompanyUser[]>([]);
    readonly usersLoading = signal(false);
    readonly usersError = signal<string | null>(null);
    readonly search = signal('');
    readonly page = signal(1);
    readonly lastPage = signal(1);
    readonly total = signal(0);
    readonly hasMore = computed(() => this.page() < this.lastPage());

    readonly selectedIds = signal<ReadonlySet<number>>(new Set());
    readonly selectedCount = computed(() => this.selectedIds().size);
    readonly allSelected = computed(
        () => this.users().length > 0 && this.users().every((u) => this.selectedIds().has(u.id)),
    );

    // --------------------------------------------------
    // MOVER
    // --------------------------------------------------

    readonly targets = signal<Company[]>([]);
    readonly targetsLoading = signal(false);
    readonly targetId = signal<number | null>(null);
    readonly moving = signal(false);
    readonly moveError = signal<string | null>(null);

    readonly targetCompany = computed(
        () => this.targets().find((c) => c.id === this.targetId()) ?? null,
    );
    readonly canMove = computed(
        () => this.targetId() !== null && this.selectedCount() > 0 && !this.moving(),
    );

    ngOnInit(): void {
        this.loadUsers(true);
    }

    // --------------------------------------------------
    // LISTA DE USUARIOS
    // --------------------------------------------------

    loadUsers(reset = false): void {
        if (reset) {
            this.page.set(1);
        }

        this.usersLoading.set(true);
        this.usersError.set(null);

        this._service
            .users(this.company().id, {
                search: this.search().trim() || undefined,
                page: this.page(),
                per_page: 20,
            })
            .pipe(takeUntilDestroyed(this._destroyRef))
            .subscribe({
                next: (res) => {
                    this.users.update((list) => (reset ? res.data : [...list, ...res.data]));
                    this.page.set(res.current_page);
                    this.lastPage.set(res.last_page);
                    this.total.set(res.total);
                    this.usersLoading.set(false);
                },
                error: (err) => {
                    this.usersError.set(apiError(err) || 'No se pudieron cargar los usuarios.');
                    this.usersLoading.set(false);
                },
            });
    }

    loadMore(): void {
        if (!this.hasMore() || this.usersLoading()) {
            return;
        }
        this.page.update((p) => p + 1);
        this.loadUsers();
    }

    onSearchChange(value: string): void {
        this.search.set(value);

        if (this._searchTimer) {
            clearTimeout(this._searchTimer);
        }

        this._searchTimer = setTimeout(() => this.loadUsers(true), 350);
    }

    // --------------------------------------------------
    // SELECCIÓN
    // --------------------------------------------------

    isSelected(id: number): boolean {
        return this.selectedIds().has(id);
    }

    toggle(id: number): void {
        this.selectedIds.update((set) => {
            const next = new Set(set);
            next.has(id) ? next.delete(id) : next.add(id);
            return next;
        });
    }

    toggleAll(): void {
        this.selectedIds.set(
            this.allSelected() ? new Set() : new Set(this.users().map((u) => u.id)),
        );
    }

    clearSelection(): void {
        this.selectedIds.set(new Set());
    }

    // --------------------------------------------------
    // MOVER USUARIOS
    // --------------------------------------------------

    startMove(): void {
        if (this.selectedCount() === 0) {
            return;
        }

        this.moveError.set(null);
        this.targetId.set(null);
        this.step.set('move');

        if (this.targets().length === 0) {
            this.loadTargets();
        }
    }

    backToDetail(): void {
        if (this.moving()) {
            return;
        }
        this.step.set('detail');
        this.moveError.set(null);
    }

    private loadTargets(): void {
        this.targetsLoading.set(true);

        this._service
            .list({ is_active: true, page: 1, per_page: 100 })
            .pipe(takeUntilDestroyed(this._destroyRef))
            .subscribe({
                next: (res) => {
                    this.targets.set(res.data.filter((c) => c.id !== this.company().id));
                    this.targetsLoading.set(false);
                },
                error: (err) => {
                    this.moveError.set(apiError(err) || 'No se pudieron cargar las empresas.');
                    this.targetsLoading.set(false);
                },
            });
    }

    confirmMove(): void {
        const targetId = this.targetId();

        if (!this.canMove() || targetId === null) {
            return;
        }

        this.moving.set(true);
        this.moveError.set(null);

        const userIds = [...this.selectedIds()];

        this._service
            .moveUsers(this.company().id, { target_company_id: targetId, user_ids: userIds })
            .pipe(takeUntilDestroyed(this._destroyRef))
            .subscribe({
                next: () => {
                    this.moving.set(false);
                    this.moved.emit(userIds.length);
                    this.clearSelection();
                    this.step.set('detail');
                    this.loadUsers(true);
                },
                error: (err) => {
                    this.moving.set(false);
                    this.moveError.set(apiError(err) || 'No se pudieron mover los usuarios.');
                },
            });
    }

    close(): void {
        if (this.moving()) {
            return;
        }
        this.closed.emit();
    }
}