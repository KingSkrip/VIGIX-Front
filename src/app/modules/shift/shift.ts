import { DatePipe } from '@angular/common';
import {
    ChangeDetectionStrategy,
    Component,
    computed,
    inject,
    OnInit,
    signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { Userservice } from 'app/core/auth/services/cruds/users/users.service';
import {
    ConfirmVariant,
    UserConfirmModalComponent,
} from 'app/shared/components/common/confirm/userconfirmmodal';
import { apiError } from 'app/shared/Utils/http-error';
import {
    ConfirmState,
    ShiftCreatePayload,
    ShiftFilters,
    ShiftForm,
    ShiftItem,
    ShiftUpdatePayload,
} from 'app/shared/types/shifts/shifts.type';
import { ShiftManagementService } from 'app/core/auth/services/shift/ShiftManagement.Service';
import { StatusFilter } from 'app/shared/types/common/common.types';

const CODE_REGEX = /^[A-Za-z0-9_-]+$/;

const EMPTY_FORM: ShiftForm = {
    company_id: null,
    name: '',
    code: '',
    start_time: '',
    end_time: '',
    is_active: true,
};

@Component({
    selector: 'shift-gest',
    standalone: true,
    imports: [FormsModule, MatIconModule, UserConfirmModalComponent],
    templateUrl: './shift.html',
    styleUrl: './shift.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: {
        '(document:keydown.escape)': 'onEsc()',
    },
})
export class ShiftComponent implements OnInit {
    private _svc = inject(ShiftManagementService);
    private _usersSvc = inject(Userservice); // solo para el catálogo de empresas

    // ---------- Constantes ----------
    private readonly PER_PAGE = 15;

    // ---------- Lista ----------
    shifts = signal<ShiftItem[]>([]);
    companies = signal<{ id: number; name: string }[]>([]);
    loading = signal(false);
    error = signal<string | null>(null);
    busyId = signal<number | null>(null);
    page = signal(1);
    lastPage = signal(1);
    total = signal(0);

    // ---------- Filtros ----------
    filtersOpen = signal(false);
    search = '';
    filterCompany: number | null = null;
    filterStatus: StatusFilter = 'all';

    // ---------- Formulario (crear / editar) ----------
    formOpen = signal(false);
    editing = signal<ShiftItem | null>(null);
    saving = signal(false);
    formError = signal<string | null>(null);
    form: ShiftForm = { ...EMPTY_FORM };

    isEdit = computed(() => this.editing() !== null);

    // ---------- Confirmación (único para todo) ----------
    confirm = signal<ConfirmState | null>(null);
    confirmBusy = signal(false);

    // ---------- Toast ----------
    toast = signal<string | null>(null);

    // ---------- Privados ----------
    private _searchTimer: ReturnType<typeof setTimeout> | null = null;
    private _toastTimer: ReturnType<typeof setTimeout> | null = null;

    ngOnInit(): void {
        // Si el usuario solo tiene una empresa, el select no se muestra
        this._usersSvc.catalogs().subscribe({
            next: (c) =>
                this.companies.set(c.companies.map((x: any) => ({ id: x.id, name: x.name }))),
        });
        this.loadList();
    }

    // =====================================================
    //  LISTA Y FILTROS
    // =====================================================
    private _filters(page: number): ShiftFilters {
        const filters: ShiftFilters = { page, per_page: this.PER_PAGE };

        const search = this.search.trim();
        if (search) filters.search = search;
        if (this.filterCompany) filters.company_id = this.filterCompany;
        if (this.filterStatus) filters.is_active = this.filterStatus === 'active';

        return filters;
    }

    loadList(): void {
        this.loading.set(true);
        this.error.set(null);

        this._svc.list(this._filters(this.page())).subscribe({
            next: (res) => {
                this.shifts.set(res.data);
                this.page.set(res.current_page);
                this.lastPage.set(res.last_page);
                this.total.set(res.total);
                this.loading.set(false);
            },
            error: (e) => {
                this.error.set(apiError(e));
                this.loading.set(false);
            },
        });
    }

    applyFilters(): void {
        this.page.set(1);
        this.loadList();
    }

    onSearch(): void {
        if (this._searchTimer) clearTimeout(this._searchTimer);
        this._searchTimer = setTimeout(() => this.applyFilters(), 350);
    }

    clearFilters(): void {
        this.search = '';
        this.filterCompany = null;
        this.filterStatus = 'all';
        this.applyFilters();
    }

    goTo(page: number): void {
        if (page < 1 || page > this.lastPage() || page === this.page()) return;
        this.page.set(page);
        this.loadList();
    }

    get showCompanySelect(): boolean {
        return this.companies().length > 1;
    }

    get activeFilters(): number {
        return (this.filterCompany ? 1 : 0) + (this.filterStatus ? 1 : 0);
    }

    // =====================================================
    //  FORMULARIO: CREAR / EDITAR
    // =====================================================
    openCreate(): void {
        this.editing.set(null);
        this.form = {
            ...EMPTY_FORM,
            // si solo hay una empresa el back la resuelve; si hay varias, hay que elegir
            company_id: this.showCompanySelect ? null : (this.companies()[0]?.id ?? null),
        };
        this.formError.set(null);
        this.formOpen.set(true);
    }

    openEdit(shift: ShiftItem): void {
        this.editing.set(shift);
        this.form = {
            company_id: shift.company.id,
            name: shift.name,
            code: shift.code,
            start_time: shift.start_time,
            end_time: shift.end_time,
            is_active: shift.is_active,
        };
        this.formError.set(null);
        this.formOpen.set(true);
    }

    closeForm(): void {
        if (this.saving()) return;
        this.formOpen.set(false);
        this.editing.set(null);
        this.formError.set(null);
    }

    /** Mensaje de validación del lado del cliente (null = todo bien) */
    private _validate(): string | null {
        const f = this.form;
        const name = f.name.trim();
        const code = f.code.trim();

        if (!name) return 'El nombre es obligatorio.';
        if (name.length > 100) return 'El nombre no puede pasar de 100 caracteres.';
        if (!code) return 'El código es obligatorio.';
        if (code.length > 40) return 'El código no puede pasar de 40 caracteres.';
        if (!CODE_REGEX.test(code)) {
            return 'El código solo admite letras, números, guion y guion bajo.';
        }
        if (!f.start_time || !f.end_time) return 'Indica hora de inicio y de fin.';
        if (f.start_time === f.end_time) return 'La hora de fin debe ser distinta a la de inicio.';
        if (!this.isEdit() && this.showCompanySelect && !f.company_id) {
            return 'Selecciona una empresa.';
        }
        return null;
    }

    /** Si el fin es menor al inicio, el turno cruza la medianoche (solo informativo) */
    get crossesMidnight(): boolean {
        const { start_time, end_time } = this.form;
        return !!start_time && !!end_time && end_time < start_time;
    }

    save(): void {
        if (this.saving()) return;

        const invalid = this._validate();
        if (invalid) {
            this.formError.set(invalid);
            return;
        }

        this.formError.set(null);
        this.saving.set(true);

        const current = this.editing();
        const f = this.form;

        if (current) {
            const payload: ShiftUpdatePayload = {
                name: f.name.trim(),
                code: f.code.trim(),
                start_time: f.start_time,
                end_time: f.end_time,
            };

            this._svc.update(current.id, payload).subscribe({
                next: (res) => this._onSaved(res.message ?? 'Turno actualizado.'),
                error: (e) => this._onSaveError(e),
            });
        } else {
            const payload: ShiftCreatePayload = {
                company_id: f.company_id,
                name: f.name.trim(),
                code: f.code.trim().toUpperCase(),
                start_time: f.start_time,
                end_time: f.end_time,
                is_active: f.is_active,
            };

            this._svc.create(payload).subscribe({
                next: (res) => this._onSaved(res.message ?? 'Turno creado.'),
                error: (e) => this._onSaveError(e),
            });
        }
    }

    private _onSaved(message: string): void {
        this.saving.set(false);
        this.formOpen.set(false);
        this.editing.set(null);
        this.showToast(message);
        this.loadList();
    }

    private _onSaveError(e: unknown): void {
        this.saving.set(false);
        this.formError.set(apiError(e));
    }

    // =====================================================
    //  CONFIRMACIÓN (modal único)
    // =====================================================
    onConfirmed(): void {
        this.confirm()?.run();
    }

    cancelConfirm(): void {
        if (this.confirmBusy()) return;
        this.confirm.set(null);
    }

    private _closeConfirm(): void {
        this.confirmBusy.set(false);
        this.confirm.set(null);
    }

    // =====================================================
    //  ESTADO
    // =====================================================
    toggleStatus(shift: ShiftItem): void {
        const next = !shift.is_active;

        this.confirm.set({
            title: next ? 'Activar turno' : 'Desactivar turno',
            message: next
                ? `¿Activar el turno ${shift.name}?`
                : `¿Desactivar el turno ${shift.name}?`,
            confirmText: next ? 'Activar' : 'Desactivar',
            variant: next ? 'success' : 'danger',
            run: () => this._doToggle(shift, next),
        });
    }

    private _doToggle(shift: ShiftItem, next: boolean): void {
        this.confirmBusy.set(true);
        this.busyId.set(shift.id);

        this._svc.updateStatus(shift.id, next).subscribe({
            next: (res) => {
                this.busyId.set(null);
                this._closeConfirm();
                this.showToast(res.message ?? (next ? 'Turno activado.' : 'Turno desactivado.'));
                this.loadList();
            },
            error: (e) => {
                this.busyId.set(null);
                this._closeConfirm();
                this.showToast(apiError(e));
            },
        });
    }

    // =====================================================
    //  ELIMINAR
    // =====================================================
    askDelete(shift: ShiftItem): void {
        this.confirm.set({
            title: 'Eliminar turno',
            message: `¿Eliminar el turno ${shift.name} (${shift.code})? Esta acción no se puede deshacer.`,
            confirmText: 'Eliminar',
            variant: 'danger',
            run: () => this._doDelete(shift),
        });
    }

    private _doDelete(shift: ShiftItem): void {
        this.confirmBusy.set(true);
        this.busyId.set(shift.id);

        this._svc.delete(shift.id).subscribe({
            next: (res) => {
                this.busyId.set(null);
                this._closeConfirm();
                this.showToast(res.message ?? 'Turno eliminado.');

                // si era el único de la última página, regresa una página
                if (this.shifts().length === 1 && this.page() > 1) {
                    this.page.update((p) => p - 1);
                }
                this.loadList();
            },
            error: (e) => {
                this.busyId.set(null);
                this._closeConfirm();
                this.showToast(apiError(e));
            },
        });
    }

    // =====================================================
    //  GLOBAL: Esc
    // =====================================================
    onEsc(): void {
        if (this.confirm()) this.cancelConfirm();
        else if (this.formOpen()) this.closeForm();
        else if (this.filtersOpen()) this.filtersOpen.set(false);
    }

    // =====================================================
    //  HELPERS
    // =====================================================
    showToast(message: string): void {
        if (this._toastTimer) clearTimeout(this._toastTimer);
        this.toast.set(message);
        this._toastTimer = setTimeout(() => this.toast.set(null), 3500);
    }
}