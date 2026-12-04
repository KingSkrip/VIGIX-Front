import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { HttpErrorResponse } from '@angular/common/http';
import { apiError } from 'app/shared/Utils/http-error';
import { ApiError, StatusFilter } from 'app/shared/types/common/common.types';
import { Company, CompanyFilters, CompanyPayload, CompanyService } from 'app/core/auth/services/company/company.service';
import { CompanyForm } from 'app/shared/types/company/company.types';
import { CompanyDetailModal } from 'app/shared/components/modals/company/details/companydetailmodal';
import { FormsCompanyComponent } from 'app/shared/components/modals/company/forms/formscompanymodal';
import { DeleteCompanyComponent } from 'app/shared/components/modals/company/delete/deletecompanymodal';

const PLATFORM_COMPANY_ID = 1;
const DEFAULT_TIMEZONE = 'America/Mexico_City';

const emptyForm = (): CompanyForm => ({
    name: '',
    tax_identifier: '',
    address: '',
    timezone: DEFAULT_TIMEZONE,
    is_active: true,
});

@Component({
    selector: 'users-company',
    standalone: true,
    imports: [FormsModule, MatIconModule, CompanyDetailModal, FormsCompanyComponent, DeleteCompanyComponent],
    templateUrl: './company.html',
    styleUrl: './company.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CompanyComponent implements OnInit {
    private readonly _service = inject(CompanyService);
    private readonly _destroyRef = inject(DestroyRef);
    private _searchTimer: ReturnType<typeof setTimeout> | null = null;

    readonly platformCompanyId = PLATFORM_COMPANY_ID;
    readonly perPageOptions = [10, 15, 25, 50];
    readonly companies = signal<Company[]>([]);
    readonly loading = signal(false);
    readonly loadError = signal<string | null>(null);
    readonly search = signal('');
    readonly statusFilter = signal<StatusFilter>('all');
    readonly page = signal(1);
    readonly perPage = signal(15);
    readonly lastPage = signal(1);
    readonly total = signal(0);
    readonly hasPrev = computed(() => this.page() > 1);
    readonly hasNext = computed(() => this.page() < this.lastPage());
    readonly isEmpty = computed(() => !this.loading() && !this.loadError() && this.companies().length === 0);
    readonly detailCompany = signal<Company | null>(null);
    readonly formOpen = signal(false);
    readonly editing = signal<Company | null>(null);
    readonly form = signal<CompanyForm>(emptyForm());
    readonly saving = signal(false);
    readonly formError = signal<string | null>(null);
    readonly fieldErrors = signal<Record<string, string[]>>({});
    readonly isEditing = computed(() => this.editing() !== null);
    readonly canSave = computed(() => this.form().name.trim().length > 0 && !this.saving());
    readonly busyIds = signal<ReadonlySet<number>>(new Set());
    readonly deleteTarget = signal<Company | null>(null);
    readonly deleteError = signal<string | null>(null);
    readonly notice = signal<{ type: 'success' | 'error'; text: string } | null>(null);
    readonly statusTabs: { key: StatusFilter; label: string }[] = [
        { key: 'all', label: 'Todas' },
        { key: 'active', label: 'Activas' },
        { key: 'inactive', label: 'Inactivas' },
    ];

    // --------------------------------------------------
    // LIFECYCLE
    // --------------------------------------------------

    ngOnInit(): void {
        this.load();
    }

    // --------------------------------------------------
    // LIST
    // --------------------------------------------------

    load(): void {
        this.loading.set(true);
        this.loadError.set(null);
        this._service
            .list(this.buildFilters())
            .pipe(takeUntilDestroyed(this._destroyRef))
            .subscribe({
                next: (res) => {
                    this.companies.set(res.data);
                    this.page.set(res.current_page);
                    this.lastPage.set(res.last_page);
                    this.total.set(res.total);
                    this.loading.set(false);
                },
                error: (err) => {
                    this.loadError.set(this.errorMessage(err, 'No se pudieron cargar las empresas.'));
                    this.loading.set(false);
                },
            });
    }

    onSearchChange(value: string): void {
        this.search.set(value);

        if (this._searchTimer) {
            clearTimeout(this._searchTimer);
        }

        this._searchTimer = setTimeout(() => {
            this.page.set(1);
            this.load();
        }, 350);
    }

    onStatusFilterChange(value: StatusFilter): void {
        this.statusFilter.set(value);
        this.page.set(1);
        this.load();
    }

    onPerPageChange(value: number): void {
        this.perPage.set(Number(value));
        this.page.set(1);
        this.load();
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

    clearFilters(): void {
        this.search.set('');
        this.statusFilter.set('all');
        this.page.set(1);
        this.load();
    }

    // --------------------------------------------------
    // DETAIL
    // --------------------------------------------------

    openDetail(company: Company): void {
        this.detailCompany.set(company);
    }

    closeDetail(): void {
        this.detailCompany.set(null);
    }

    onUsersMoved(moved: number): void {
        this.load();
        this.showNotice('success', `${moved} usuario(s) movido(s) correctamente.`);
    }

    // --------------------------------------------------
    // CREATE / EDIT
    // --------------------------------------------------

    openCreate(): void {
        this.editing.set(null);
        this.form.set(emptyForm());
        this.resetFormErrors();
        this.formOpen.set(true);
    }

    openEdit(company: Company): void {
        this.editing.set(company);
        this.form.set({
            name: company.name,
            tax_identifier: company.tax_identifier ?? '',
            address: company.address ?? '',
            timezone: company.timezone,
            is_active: company.is_active,
        });
        this.resetFormErrors();
        this.formOpen.set(true);
    }

    closeForm(): void {
        if (this.saving()) {
            return;
        }

        this.formOpen.set(false);
        this.editing.set(null);
        this.resetFormErrors();
    }

    patchForm<K extends keyof CompanyForm>(key: K, value: CompanyForm[K]): void {
        this.form.update((f) => ({ ...f, [key]: value }));
        if (this.fieldErrors()[key]) {
            this.fieldErrors.update(({ [key]: _removed, ...rest }) => rest);
        }
    }

    save(): void {
        if (!this.canSave()) {
            return;
        }

        this.saving.set(true);
        this.resetFormErrors();

        const current = this.editing();
        const request$ = current
            ? this._service.update(current.id, this.toUpdatePayload())
            : this._service.create(this.toCreatePayload());

        request$.pipe(takeUntilDestroyed(this._destroyRef)).subscribe({
            next: (res) => {
                this.saving.set(false);
                this.formOpen.set(false);
                this.editing.set(null);
                this.showNotice('success', res.message);
                this.load();
            },
            error: (err: HttpErrorResponse) => {
                this.saving.set(false);

                const body = err.error as ApiError | null;
                if (err.status === 422 && body?.errors) {
                    this.fieldErrors.set(body.errors);
                }

                this.formError.set(this.errorMessage(err, 'No se pudo guardar la empresa.'));
            },
        });
    }

    // --------------------------------------------------
    // STATUS
    // --------------------------------------------------

    canToggleStatus(company: Company): boolean {
        return !(company.id === PLATFORM_COMPANY_ID && company.is_active);
    }

    toggleStatus(company: Company): void {
        if (this.isBusy(company.id) || !this.canToggleStatus(company)) {
            return;
        }

        this.setBusy(company.id, true);

        this._service
            .setStatus(company.id, !company.is_active)
            .pipe(takeUntilDestroyed(this._destroyRef))
            .subscribe({
                next: (res) => {
                    this.replaceCompany(res.data);
                    this.setBusy(company.id, false);
                    this.showNotice('success', res.message);
                },
                error: (err) => {
                    this.setBusy(company.id, false);
                    this.showNotice('error', this.errorMessage(err, 'No se pudo cambiar el estatus.'));
                },
            });
    }

    // --------------------------------------------------
    // DELETE
    // --------------------------------------------------

    canDelete(company: Company): boolean {
        return company.id !== PLATFORM_COMPANY_ID;
    }

    deleteBlockedReason(company: Company): string | null {
        if (company.id === PLATFORM_COMPANY_ID) {
            return 'La empresa de la plataforma no se puede eliminar.';
        }
        if (company.users_count > 0) {
            return `Tiene ${company.users_count} usuario(s). Muévelos o elimínalos primero.`;
        }
        if (company.wings_count > 0) {
            return `Tiene ${company.wings_count} ala(s). Elimínalas primero.`;
        }
        return null;
    }

    askDelete(company: Company): void {
        if (!this.canDelete(company)) {
            return;
        }

        this.deleteError.set(this.deleteBlockedReason(company));
        this.deleteTarget.set(company);
    }

    cancelDelete(): void {
        const target = this.deleteTarget();
        if (target && this.isBusy(target.id)) {
            return;
        }

        this.deleteTarget.set(null);
        this.deleteError.set(null);
    }

    confirmDelete(): void {
        const target = this.deleteTarget();

        if (!target || this.isBusy(target.id) || this.deleteBlockedReason(target)) {
            return;
        }

        this.deleteError.set(null);
        this.setBusy(target.id, true);

        this._service
            .delete(target.id)
            .pipe(takeUntilDestroyed(this._destroyRef))
            .subscribe({
                next: (res) => {
                    this.setBusy(target.id, false);
                    this.deleteTarget.set(null);
                    this.showNotice('success', res.message);
                    if (this.companies().length === 1 && this.page() > 1) {
                        this.page.update((p) => p - 1);
                    }
                    this.load();
                },
                error: (err) => {
                    this.setBusy(target.id, false);
                    this.deleteError.set(this.errorMessage(err, 'No se pudo eliminar la empresa.'));
                },
            });
    }

    // --------------------------------------------------
    // HELPERS
    // --------------------------------------------------

    isBusy(id: number): boolean {
        return this.busyIds().has(id);
    }

    dismissNotice(): void {
        this.notice.set(null);
    }

    private buildFilters(): CompanyFilters {
        const status = this.statusFilter();

        return {
            search: this.search().trim() || undefined,
            is_active: status === 'all' ? undefined : status === 'active',
            page: this.page(),
            per_page: this.perPage(),
        };
    }

    private toCreatePayload(): CompanyPayload {
        const f = this.form();

        return {
            name: f.name.trim(),
            tax_identifier: f.tax_identifier.trim() || null,
            address: f.address.trim() || null,
            timezone: f.timezone || DEFAULT_TIMEZONE,
            is_active: f.is_active,
        };
    }

    private toUpdatePayload(): Partial<Omit<CompanyPayload, 'is_active'>> {
        const { is_active: _ignored, ...rest } = this.toCreatePayload();
        return rest;
    }

    private replaceCompany(updated: Company): void {
        this.companies.update((list) => list.map((c) => (c.id === updated.id ? updated : c)));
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

    private resetFormErrors(): void {
        this.formError.set(null);
        this.fieldErrors.set({});
    }

    private showNotice(type: 'success' | 'error', text: string): void {
        this.notice.set({ type, text });
        setTimeout(() => {
            if (this.notice()?.text === text) {
                this.notice.set(null);
            }
        }, 4000);
    }

    private errorMessage(err: unknown, fallback: string): string {
        return apiError(err) || fallback;
    }
}