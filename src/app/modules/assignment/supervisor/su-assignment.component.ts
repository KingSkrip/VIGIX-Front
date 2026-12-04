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
import { ShiftManagementService } from 'app/core/auth/services/shift/ShiftManagement.Service';
import { SupervisorAssignmentService } from 'app/core/auth/services/guardassignment/supervisor-assignment.service';
import {
    ConfirmVariant,
    UserConfirmModalComponent,
} from 'app/shared/components/common/confirm/userconfirmmodal';
import { apiError } from 'app/shared/Utils/http-error';
import {
    SupervisorAssignmentCreatePayload,
    SupervisorAssignmentFilters,
    SupervisorAssignmentItem,
    SupervisorAssignmentUpdatePayload,
} from 'app/shared/types/assignment/supervisor/supervisor-assignment.type';
import { StatusFilter } from 'app/shared/types/common/common.types';

// ---------- Tipos locales ----------
interface ConfirmState {
    title: string;
    message: string;
    confirmText: string;
    variant: ConfirmVariant;
    run: () => void;
}

interface SupervisorForm {
    company_id: number | null;
    supervisor_id: number | null;
    guard_id: number | null;
    shift_id: number | null; // opcional: null = sin turno
    valid_from: string; // "YYYY-MM-DD"
    valid_until: string; // "" = sin fecha fin
    is_active: boolean;
}

interface Option {
    id: number;
    label: string;
}

const EMPTY_FORM: SupervisorForm = {
    company_id: null,
    supervisor_id: null,
    guard_id: null,
    shift_id: null,
    valid_from: '',
    valid_until: '',
    is_active: true,
};

@Component({
    selector: 'su-assignment-gest',
    standalone: true,
    imports: [FormsModule, MatIconModule, UserConfirmModalComponent],
    templateUrl: './su-assignment.html',
    styleUrl: './su-assignment.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: {
        '(document:keydown.escape)': 'onEsc()',
    },
})
export class SuAssignmentComponent implements OnInit {
    private _svc = inject(SupervisorAssignmentService);
    private _shiftsSvc = inject(ShiftManagementService);
    private _usersSvc = inject(Userservice);

    // ---------- Constantes ----------
    private readonly PER_PAGE = 15;
    private readonly CATALOG_SIZE = 100; // máximo que acepta el back en per_page

    // ---------- Lista ----------
    items = signal<SupervisorAssignmentItem[]>([]);
    loading = signal(false);
    error = signal<string | null>(null);
    busyId = signal<number | null>(null);
    page = signal(1);
    lastPage = signal(1);
    total = signal(0);

    // ---------- Catálogos ----------
    companies = signal<Option[]>([]);
    supervisors = signal<Option[]>([]);
    guards = signal<Option[]>([]);
    shifts = signal<Option[]>([]);
    catalogLoading = signal(false);

    // ---------- Filtros ----------
    filtersOpen = signal(false);
    filterCompany: number | null = null;
    filterSupervisor: number | null = null;
    filterGuard: number | null = null;
    filterStatus: StatusFilter = 'all';

    // ---------- Formulario (crear / editar) ----------
    formOpen = signal(false);
    editing = signal<SupervisorAssignmentItem | null>(null);
    saving = signal(false);
    formError = signal<string | null>(null);
    form: SupervisorForm = { ...EMPTY_FORM };

    isEdit = computed(() => this.editing() !== null);

    // ---------- Confirmación (único para todo) ----------
    confirm = signal<ConfirmState | null>(null);
    confirmBusy = signal(false);

    // ---------- Toast ----------
    toast = signal<string | null>(null);
    private _toastTimer: ReturnType<typeof setTimeout> | null = null;

    ngOnInit(): void {
        this._usersSvc.catalogs().subscribe({
            next: (c) =>
                this.companies.set(
                    c.companies.map((x: any) => ({ id: x.id, label: x.name })),
                ),
        });
        this.loadCatalogs(null);
        this.loadList();
    }

    // =====================================================
    //  CATÁLOGOS (supervisores, guardias y turnos)
    // =====================================================
    private _usersParams(companyId: number | null, roleId: number | null) {
        return {
            search: '',
            company_id: companyId,
            role_id: roleId,
            status: 'active' as const,
            page: 1,
            per_page: this.CATALOG_SIZE,
        };
    }

    /** Carga supervisores, guardias y turnos activos; si hay empresa, solo los de esa empresa */
    loadCatalogs(companyId: number | null): void {
        this.catalogLoading.set(true);

        // TODO: pon aquí el id del rol "supervisor" (o jefe) para filtrarlos
        this._usersSvc.list(this._usersParams(companyId, null)).subscribe({
            next: (res) =>
                this.supervisors.set(
                    res.data.map((u: any) => ({ id: u.id, label: u.full_name })),
                ),
            error: (e) => this.showToast(apiError(e)),
        });

        // TODO: pon aquí el id del rol "guardia"
        this._usersSvc.list(this._usersParams(companyId, null)).subscribe({
            next: (res) =>
                this.guards.set(res.data.map((u: any) => ({ id: u.id, label: u.full_name }))),
            error: (e) => this.showToast(apiError(e)),
        });

        this._shiftsSvc
            .list({
                company_id: companyId ?? undefined,
                is_active: true,
                per_page: this.CATALOG_SIZE,
                page: 1,
            })
            .subscribe({
                next: (res) => {
                    this.shifts.set(
                        res.data.map((s) => ({
                            id: s.id,
                            label: `${s.name} (${s.start_time} - ${s.end_time})`,
                        })),
                    );
                    this.catalogLoading.set(false);
                },
                error: (e) => {
                    this.catalogLoading.set(false);
                    this.showToast(apiError(e));
                },
            });
    }

    /** Superadmin cambia la empresa dentro del formulario */
    onFormCompanyChange(): void {
        this.form.supervisor_id = null;
        this.form.guard_id = null;
        this.form.shift_id = null;
        this.loadCatalogs(this.form.company_id);
    }

    // =====================================================
    //  LISTA Y FILTROS
    // =====================================================
    private _filters(page: number): SupervisorAssignmentFilters {
        const filters: SupervisorAssignmentFilters = { page, per_page: this.PER_PAGE };

        if (this.filterCompany) filters.company_id = this.filterCompany;
        if (this.filterSupervisor) filters.supervisor_id = this.filterSupervisor;
        if (this.filterGuard) filters.guard_id = this.filterGuard;
        if (this.filterStatus !== 'all') filters.is_active = this.filterStatus === 'active';

        return filters;
    }

    loadList(): void {
        this.loading.set(true);
        this.error.set(null);

        this._svc.list(this._filters(this.page())).subscribe({
            next: (res) => {
                this.items.set(res.data);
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

    clearFilters(): void {
        this.filterCompany = null;
        this.filterSupervisor = null;
        this.filterGuard = null;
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
        return (
            (this.filterCompany ? 1 : 0) +
            (this.filterSupervisor ? 1 : 0) +
            (this.filterGuard ? 1 : 0) +
            (this.filterStatus !== 'all' ? 1 : 0)
        );
    }

    // =====================================================
    //  FORMULARIO: CREAR / EDITAR
    // =====================================================
    openCreate(): void {
        this.editing.set(null);
        this.form = {
            ...EMPTY_FORM,
            valid_from: this._today(),
            // con una sola empresa el back la resuelve; con varias, hay que elegir
            company_id: this.showCompanySelect ? null : (this.companies()[0]?.id ?? null),
        };
        this.formError.set(null);
        this.formOpen.set(true);
    }

    openEdit(item: SupervisorAssignmentItem): void {
        this.editing.set(item);
        this.form = {
            company_id: item.company.id,
            supervisor_id: item.supervisor.id,
            guard_id: item.guard.id,
            shift_id: item.shift?.id ?? null,
            valid_from: item.valid_from,
            valid_until: item.valid_until ?? '',
            is_active: item.is_active,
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

        if (!this.isEdit()) {
            if (this.showCompanySelect && !f.company_id) return 'Selecciona una empresa.';
            if (!f.supervisor_id) return 'Selecciona un supervisor.';
            if (!f.guard_id) return 'Selecciona un guardia.';
            if (f.supervisor_id === f.guard_id) {
                return 'El supervisor y el guardia deben ser personas distintas.';
            }
        }
        if (!f.valid_from) return 'Indica la fecha de inicio.';
        // "YYYY-MM-DD" se compara bien como texto
        if (f.valid_until && f.valid_until < f.valid_from) {
            return 'La fecha fin no puede ser anterior a la de inicio.';
        }
        return null;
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
            const payload: SupervisorAssignmentUpdatePayload = {
                shift_id: f.shift_id,
                valid_from: f.valid_from,
                valid_until: f.valid_until || null,
                is_active: f.is_active,
            };

            this._svc.update(current.id, payload).subscribe({
                next: (res) => this._onSaved(res.message ?? 'Asignación actualizada.'),
                error: (e) => this._onSaveError(e),
            });
        } else {
            const payload: SupervisorAssignmentCreatePayload = {
                company_id: f.company_id,
                supervisor_id: f.supervisor_id!,
                guard_id: f.guard_id!,
                shift_id: f.shift_id,
                valid_from: f.valid_from,
                valid_until: f.valid_until || null,
            };

            this._svc.create(payload).subscribe({
                next: (res) => this._onSaved(res.message ?? 'Asignación creada.'),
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
    //  ESTADO (activar / desactivar vía PUT)
    // =====================================================
    toggleStatus(item: SupervisorAssignmentItem): void {
        const next = !item.is_active;
        const who = `${item.supervisor.name} → ${item.guard.name}`;

        this.confirm.set({
            title: next ? 'Activar asignación' : 'Desactivar asignación',
            message: next
                ? `¿Activar la asignación ${who}?`
                : `¿Desactivar la asignación ${who}?`,
            confirmText: next ? 'Activar' : 'Desactivar',
            variant: next ? 'success' : 'danger',
            run: () => this._doToggle(item, next),
        });
    }

    private _doToggle(item: SupervisorAssignmentItem, next: boolean): void {
        this.confirmBusy.set(true);
        this.busyId.set(item.id);

        this._svc.update(item.id, { is_active: next }).subscribe({
            next: (res) => {
                this.busyId.set(null);
                this._closeConfirm();
                this.showToast(
                    res.message ?? (next ? 'Asignación activada.' : 'Asignación desactivada.'),
                );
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
    //  FINALIZAR (DELETE: no borra, termina la asignación)
    // =====================================================
    askEnd(item: SupervisorAssignmentItem): void {
        this.confirm.set({
            title: 'Finalizar asignación',
            message: `¿Finalizar la asignación de ${item.guard.name} con el supervisor ${item.supervisor.name}? El guardia dejará de estar a su cargo.`,
            confirmText: 'Finalizar',
            variant: 'danger',
            run: () => this._doEnd(item),
        });
    }

    private _doEnd(item: SupervisorAssignmentItem): void {
        this.confirmBusy.set(true);
        this.busyId.set(item.id);

        this._svc.end(item.id).subscribe({
            next: (res) => {
                this.busyId.set(null);
                this._closeConfirm();
                this.showToast(res.message ?? 'Asignación finalizada.');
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

    /** Fecha local de hoy en "YYYY-MM-DD" (toISOString daría la fecha en UTC) */
    private _today(): string {
        const d = new Date();
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        const dd = String(d.getDate()).padStart(2, '0');
        return `${d.getFullYear()}-${mm}-${dd}`;
    }
}