import {
    ChangeDetectionStrategy,
    Component,
    computed,
    DestroyRef,
    inject,
    OnInit,
    signal,
    viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { Role, RoleDetail, RoleService } from 'app/core/auth/services/role/role.service';
import { apiError } from 'app/shared/Utils/http-error';
import { DeleteRoleComponent } from 'app/shared/components/modals/rolesmanagement/delete/deleterolemodal';
import { DetailsRoleComponent } from 'app/shared/components/modals/rolesmanagement/details/detailsrolemodal';
import { FormsRoleComponent } from 'app/shared/components/modals/rolesmanagement/forms/formsrolemodal';
import { StatusFilter } from 'app/shared/types/common/common.types';


@Component({
    selector: 'users-role',
    standalone: true,
    imports: [FormsModule, MatIconModule, DeleteRoleComponent, DetailsRoleComponent, FormsRoleComponent],
    templateUrl: './role.html',
    styleUrl: './role.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: 'flex flex-auto flex-col min-h-0' },
})
export class RoleComponent implements OnInit {
    private readonly _service = inject(RoleService);
    private readonly _destroyRef = inject(DestroyRef);

    /** Referencia al panel de permisos (si está abierto) para consultar cambios sin guardar. */
    private readonly details = viewChild(DetailsRoleComponent);

    // --------------------------------------------------
    // UI MÓVIL (popover de filtros + bottom sheet de acciones)
    // --------------------------------------------------

    readonly filtersOpen = signal(false);
    readonly sheetRole = signal<Role | null>(null);

    // --------------------------------------------------
    // LISTA DE ROLES (el API no pagina: se filtra en cliente)
    // --------------------------------------------------

    readonly roles = signal<Role[]>([]);
    readonly loading = signal(false);
    readonly loadError = signal<string | null>(null);

    readonly search = signal('');
    readonly statusFilter = signal<StatusFilter>('all');

    readonly filteredRoles = computed(() => {
        const term = this.search().trim().toLowerCase();
        const status = this.statusFilter();

        return this.roles().filter((r) => {
            if (status === 'active' && !r.is_active) {
                return false;
            }
            if (status === 'inactive' && r.is_active) {
                return false;
            }
            return (
                !term ||
                r.name.toLowerCase().includes(term) ||
                r.slug.toLowerCase().includes(term) ||
                (r.description ?? '').toLowerCase().includes(term)
            );
        });
    });

    readonly isEmpty = computed(
        () => !this.loading() && !this.loadError() && this.filteredRoles().length === 0,
    );

    readonly hasActiveFilters = computed(() => !!this.search().trim() || this.statusFilter() !== 'all');

    /** Filtros del popover móvil (el buscador va aparte, siempre visible). */
    readonly activeFiltersCount = computed(() => (this.statusFilter() !== 'all' ? 1 : 0));

    // --------------------------------------------------
    // MODAL: PERMISOS DEL ROL
    // --------------------------------------------------

    /** Id del rol abierto en el panel de permisos (null = cerrado). */
    readonly detailRoleId = signal<number | null>(null);

    /** Rol al que se quiere cambiar teniendo cambios sin guardar (pide confirmación). */
    readonly pendingSelect = signal<Role | null>(null);

    // --------------------------------------------------
    // MODAL: CREAR / EDITAR
    // --------------------------------------------------

    readonly formOpen = signal(false);
    /** Rol que se edita; null = crear uno nuevo. */
    readonly formRole = signal<Role | null>(null);

    // --------------------------------------------------
    // MODAL: ELIMINAR
    // --------------------------------------------------

    readonly deleteTarget = signal<Role | null>(null);

    // --------------------------------------------------
    // AVISOS
    // --------------------------------------------------

    readonly notice = signal<{ type: 'success' | 'error'; text: string } | null>(null);

    // --------------------------------------------------
    // LIFECYCLE
    // --------------------------------------------------

    ngOnInit(): void {
        this.load();
    }

    // --------------------------------------------------
    // CARGA Y FILTROS
    // --------------------------------------------------

    load(): void {
        this.loading.set(true);
        this.loadError.set(null);

        this._service
            .list()
            .pipe(takeUntilDestroyed(this._destroyRef))
            .subscribe({
                next: (roles) => {
                    this.roles.set(roles);
                    this.loading.set(false);
                },
                error: (err) => {
                    this.loadError.set(this.errorMessage(err, 'No se pudieron cargar los roles.'));
                    this.loading.set(false);
                },
            });
    }

    clearFilters(): void {
        this.search.set('');
        this.statusFilter.set('all');
    }

    /** Limpia solo lo del popover móvil; la búsqueda se conserva. */
    clearDrawerFilters(): void {
        this.statusFilter.set('all');
    }

    // --------------------------------------------------
    // BOTTOM SHEET MÓVIL
    // --------------------------------------------------

    openActions(role: Role): void {
        this.sheetRole.set(role);
    }

    closeActions(): void {
        this.sheetRole.set(null);
    }

    // --------------------------------------------------
    // PERMISOS DEL ROL
    // --------------------------------------------------

    selectRole(role: Role): void {
        if (this.detailRoleId() === role.id) {
            return;
        }

        // Cambiar de rol con cambios sin guardar: se pregunta primero.
        if (this.details()?.isDirty()) {
            this.pendingSelect.set(role);
            return;
        }

        this.detailRoleId.set(role.id);
    }

    /** Descarta los cambios del rol actual y abre el rol elegido. */
    confirmDiscard(): void {
        const target = this.pendingSelect();
        this.pendingSelect.set(null);

        if (target) {
            this.detailRoleId.set(target.id);
        }
    }

    keepEditing(): void {
        this.pendingSelect.set(null);
    }

    closeDetail(): void {
        this.pendingSelect.set(null);
        this.detailRoleId.set(null);
    }

    onPermissionsSaved({ role, message }: { role: RoleDetail; message: string }): void {
        this.upsertRole(role);
        this.showNotice('success', message);
    }

    // --------------------------------------------------
    // CREAR / EDITAR
    // --------------------------------------------------

    openCreate(): void {
        this.formRole.set(null);
        this.formOpen.set(true);
    }

    openEdit(role: Role): void {
        this.formRole.set(role);
        this.formOpen.set(true);
    }

    closeForm(): void {
        this.formOpen.set(false);
        this.formRole.set(null);
    }

    onFormSaved({ role, message, created }: { role: RoleDetail; message: string; created: boolean }): void {
        this.closeForm();
        this.upsertRole(role);
        this.showNotice('success', message);

        if (created) {
            // Rol nuevo: se abre directo para asignarle permisos.
            this.detailRoleId.set(role.id);
            return;
        }

        // Se editó el rol abierto: se refresca su encabezado (salvo que haya cambios sin guardar).
        if (this.detailRoleId() === role.id) {
            const panel = this.details();

            if (panel && !panel.isDirty()) {
                panel.loadDetail(role.id);
            }
        }
    }

    // --------------------------------------------------
    // ELIMINAR
    // --------------------------------------------------

    askDelete(role: Role): void {
        this.deleteTarget.set(role);
    }

    cancelDelete(): void {
        this.deleteTarget.set(null);
    }

    onDeleted({ id, message }: { id: number; message: string }): void {
        this.deleteTarget.set(null);
        this.roles.update((list) => list.filter((r) => r.id !== id));

        if (this.detailRoleId() === id) {
            this.closeDetail();
        }

        this.showNotice('success', message);
    }

    // --------------------------------------------------
    // HELPERS
    // --------------------------------------------------

    dismissNotice(): void {
        this.notice.set(null);
    }

    /** Inserta o reemplaza el rol en la lista, guardando solo los campos del resumen. */
    private upsertRole(updated: Role): void {
        const summary: Role = {
            id: updated.id,
            name: updated.name,
            slug: updated.slug,
            description: updated.description,
            is_active: updated.is_active,
            is_system: updated.is_system,
            permissions_count: updated.permissions_count,
            users_count: updated.users_count,
        };

        this.roles.update((list) => {
            const exists = list.some((r) => r.id === summary.id);
            return exists ? list.map((r) => (r.id === summary.id ? summary : r)) : [...list, summary];
        });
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