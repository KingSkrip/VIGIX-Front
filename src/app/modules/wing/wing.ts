import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { Company, CompanyService } from 'app/core/auth/services/company/company.service';
import { Wing, WingFilters, WingService } from 'app/core/auth/services/wing/wing.service';
import { apiError } from 'app/shared/Utils/http-error';
import { DeleteWingsComponent } from 'app/shared/components/modals/wingmanagement/delete/deletewingsmodal';
import { DetailsWingsComponent } from 'app/shared/components/modals/wingmanagement/details/detailswingsmodal';
import { FormsWingsComponent } from 'app/shared/components/modals/wingmanagement/forms/formswingsmodal';
import { StatusFilter } from 'app/shared/types/common/common.types';


@Component({
    selector: 'Wing-company',
    standalone: true,
    imports: [FormsModule, MatIconModule, DeleteWingsComponent, DetailsWingsComponent, FormsWingsComponent],
    templateUrl: './wing.html',
    styleUrl: './wing.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: 'flex flex-auto flex-col min-h-0' },
})
export class WingComponent implements OnInit {
    private readonly _service = inject(WingService);
    private readonly _companyService = inject(CompanyService);
    private readonly _destroyRef = inject(DestroyRef);
    private _searchTimer: ReturnType<typeof setTimeout> | null = null;
    private _noticeTimer: ReturnType<typeof setTimeout> | null = null;

    readonly perPageOptions = [10, 15, 25, 50];

    // --------------------------------------------------
    // UI MÓVIL (popover de filtros + bottom sheet de acciones)
    // --------------------------------------------------

    readonly filtersOpen = signal(false);
    readonly sheetWing = signal<Wing | null>(null);

    // --------------------------------------------------
    // EMPRESAS (solo tiene sentido elegir si hay más de una: superadmin)
    // --------------------------------------------------

    readonly companies = signal<Company[]>([]);
    /** Con una sola empresa en alcance no se muestran selects: se usa esa. */
    readonly showCompanySelect = computed(() => this.companies().length > 1);

    // --------------------------------------------------
    // LISTADO
    // --------------------------------------------------

    readonly wings = signal<Wing[]>([]);
    readonly loading = signal(false);
    readonly loadError = signal<string | null>(null);
    readonly search = signal('');
    readonly statusFilter = signal<StatusFilter>('all');
    readonly companyFilter = signal<number | null>(null);
    readonly page = signal(1);
    readonly perPage = signal(15);
    readonly lastPage = signal(1);
    readonly total = signal(0);
    readonly hasPrev = computed(() => this.page() > 1);
    readonly hasNext = computed(() => this.page() < this.lastPage());
    readonly isEmpty = computed(() => !this.loading() && !this.loadError() && this.wings().length === 0);
    readonly hasActiveFilters = computed(
        () => !!this.search().trim() || this.statusFilter() !== 'all' || this.companyFilter() !== null,
    );

    /** Filtros del popover móvil (el buscador va aparte, siempre visible). */
    readonly activeFiltersCount = computed(
        () => (this.statusFilter() !== 'all' ? 1 : 0) + (this.companyFilter() !== null ? 1 : 0),
    );

    // --------------------------------------------------
    // MODALES (formulario, detalle, eliminar)
    // --------------------------------------------------

    readonly formOpen = signal(false);
    readonly editing = signal<Wing | null>(null);

    readonly detailWing = signal<Wing | null>(null);

    readonly deleteTarget = signal<Wing | null>(null);
    readonly deleting = signal(false);
    readonly deleteError = signal<string | null>(null);

    // --------------------------------------------------
    // ESTATUS / AVISOS
    // --------------------------------------------------

    readonly busyIds = signal<ReadonlySet<number>>(new Set());
    readonly notice = signal<{ type: 'success' | 'error'; text: string } | null>(null);

    // --------------------------------------------------
    // LIFECYCLE
    // --------------------------------------------------

    ngOnInit(): void {
        this.loadCompanies();
        this.load();
    }

    // --------------------------------------------------
    // CARGA
    // --------------------------------------------------

    /**
     * Sin permiso companies.view el API responde 403: en ese caso simplemente
     * no hay selector y el backend usa la empresa del usuario.
     */
    private loadCompanies(): void {
        this._companyService
            .list({ per_page: 100, is_active: true })
            .pipe(takeUntilDestroyed(this._destroyRef))
            .subscribe({
                next: (res) => this.companies.set(res.data),
                error: () => this.companies.set([]),
            });
    }

    load(): void {
        this.loading.set(true);
        this.loadError.set(null);

        this._service
            .list(this.buildFilters())
            .pipe(takeUntilDestroyed(this._destroyRef))
            .subscribe({
                next: (res) => {
                    this.wings.set(res.data);
                    this.page.set(res.current_page);
                    this.lastPage.set(res.last_page);
                    this.total.set(res.total);
                    this.loading.set(false);
                },
                error: (err) => {
                    this.loadError.set(this.errorMessage(err, 'No se pudieron cargar las alas.'));
                    this.loading.set(false);
                },
            });
    }

    // --------------------------------------------------
    // FILTROS Y PAGINACIÓN
    // --------------------------------------------------

    onSearchChange(value: string): void {
        this.search.set(value);

        if (this._searchTimer) {
            clearTimeout(this._searchTimer);
        }

        this._searchTimer = setTimeout(() => this.applyFilters(), 350);
    }

    onStatusFilterChange(value: StatusFilter): void {
        this.statusFilter.set(value);
        this.applyFilters();
    }

    onCompanyFilterChange(value: number | null): void {
        this.companyFilter.set(value ? Number(value) : null);
        this.applyFilters();
    }

    onPerPageChange(value: number): void {
        this.perPage.set(Number(value));
        this.applyFilters();
    }

    clearFilters(): void {
        this.search.set('');
        this.statusFilter.set('all');
        this.companyFilter.set(null);
        this.applyFilters();
    }

    /** Limpia solo lo del popover móvil; la búsqueda se conserva. */
    clearDrawerFilters(): void {
        this.statusFilter.set('all');
        this.companyFilter.set(null);
        this.applyFilters();
    }

    goToPage(page: number): void {
        if (page < 1 || page > this.lastPage() || page === this.page()) {
            return;
        }

        this.page.set(page);
        this.load();
    }

    prevPage(): void {
        this.goToPage(this.page() - 1);
    }

    nextPage(): void {
        this.goToPage(this.page() + 1);
    }

    private applyFilters(): void {
        this.page.set(1);
        this.load();
    }

    // --------------------------------------------------
    // BOTTOM SHEET MÓVIL
    // --------------------------------------------------

    openActions(wing: Wing): void {
        this.sheetWing.set(wing);
    }

    closeActions(): void {
        this.sheetWing.set(null);
    }

    // --------------------------------------------------
    // DETALLE
    // --------------------------------------------------

    openDetail(wing: Wing): void {
        this.detailWing.set(wing);
    }

    closeDetail(): void {
        this.detailWing.set(null);
    }

    // --------------------------------------------------
    // CREAR / EDITAR
    // --------------------------------------------------

    openCreate(): void {
        this.editing.set(null);
        this.formOpen.set(true);
    }

    openEdit(wing: Wing): void {
        this.editing.set(wing);
        this.formOpen.set(true);
    }

    closeForm(): void {
        this.formOpen.set(false);
        this.editing.set(null);
    }

    onSaved(message: string): void {
        this.closeForm();
        this.showNotice('success', message);
        this.load();
    }

    // --------------------------------------------------
    // ESTATUS
    // --------------------------------------------------

    toggleStatus(wing: Wing): void {
        if (this.isBusy(wing.id)) {
            return;
        }

        this.setBusy(wing.id, true);

        this._service
            .setStatus(wing.id, !wing.is_active)
            .pipe(takeUntilDestroyed(this._destroyRef))
            .subscribe({
                next: (res) => {
                    this.setBusy(wing.id, false);
                    this.wings.update((list) => list.map((w) => (w.id === res.data.id ? res.data : w)));
                    this.showNotice('success', res.message);
                },
                error: (err) => {
                    this.setBusy(wing.id, false);
                    this.showNotice('error', this.errorMessage(err, 'No se pudo cambiar el estatus.'));
                },
            });
    }

    // --------------------------------------------------
    // ELIMINAR
    // --------------------------------------------------

    askDelete(wing: Wing): void {
        this.deleteError.set(null);
        this.deleteTarget.set(wing);
    }

    cancelDelete(): void {
        if (this.deleting()) {
            return;
        }

        this.deleteTarget.set(null);
        this.deleteError.set(null);
    }

    confirmDelete(): void {
        const target = this.deleteTarget();

        if (!target || this.deleting()) {
            return;
        }

        this.deleting.set(true);
        this.deleteError.set(null);

        this._service
            .delete(target.id)
            .pipe(takeUntilDestroyed(this._destroyRef))
            .subscribe({
                next: (res) => {
                    this.deleting.set(false);
                    this.deleteTarget.set(null);
                    this.showNotice('success', res.message);

                    // Si era el último de la página, retrocede una.
                    if (this.wings().length === 1 && this.page() > 1) {
                        this.page.update((p) => p - 1);
                    }
                    this.load();
                },
                error: (err) => {
                    this.deleting.set(false);
                    this.deleteError.set(this.errorMessage(err, 'No se pudo eliminar el ala.'));
                },
            });
    }

    // --------------------------------------------------
    // HELPERS
    // --------------------------------------------------

    isBusy(id: number): boolean {
        return this.busyIds().has(id);
    }

    companyName(companyId: number): string | null {
        return this.companies().find((c) => c.id === companyId)?.name ?? null;
    }

    dismissNotice(): void {
        this.notice.set(null);
    }

    trackById = (_: number, wing: Wing): number => wing.id;

    private buildFilters(): WingFilters {
        const status = this.statusFilter();

        return {
            search: this.search().trim() || undefined,
            is_active: status === 'all' ? undefined : status === 'active',
            company_id: this.companyFilter() ?? undefined,
            page: this.page(),
            per_page: this.perPage(),
        };
    }

    private setBusy(id: number, busy: boolean): void {
        this.busyIds.update((set) => {
            const next = new Set(set);
            if (busy) {
                next.add(id);
            } else {
                next.delete(id);
            }
            return next;
        });
    }

    private showNotice(type: 'success' | 'error', text: string): void {
        if (this._noticeTimer) {
            clearTimeout(this._noticeTimer);
        }

        this.notice.set({ type, text });
        this._noticeTimer = setTimeout(() => this.notice.set(null), 4000);
    }

    private errorMessage(err: unknown, fallback: string): string {
        return apiError(err) || fallback;
    }
}