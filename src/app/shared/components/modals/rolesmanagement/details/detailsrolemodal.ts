import {
    ChangeDetectionStrategy,
    Component,
    computed,
    DestroyRef,
    effect,
    inject,
    input,
    OnInit,
    output,
    signal,
    untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { Subscription } from 'rxjs';
import { PermissionModule, RoleDetail, RoleService } from 'app/core/auth/services/role/role.service';
import { apiError } from 'app/shared/Utils/http-error';
import { ModuleState } from 'app/shared/types/role/role.type';

/** El superadmin siempre tiene todos los permisos y el API no deja editarlos. */
const SUPERADMIN_SLUG = 'superadmin';

@Component({
    selector: 'role-details-modal',
    standalone: true,
    imports: [MatIconModule],
    templateUrl: './detailsrolemodal.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: {},
})
export class DetailsRoleComponent implements OnInit {
    private readonly _service = inject(RoleService);
    private readonly _destroyRef = inject(DestroyRef);
    readonly editRequested = output<RoleDetail>();
    private _detailSub?: Subscription;

    // --------------------------------------------------
    // INPUTS / OUTPUTS
    // --------------------------------------------------

    /** Id del rol a mostrar. Si cambia, se vuelve a cargar el detalle. */
    readonly roleId = input.required<number>();

    /** El usuario cerró el modal (ya confirmó descartar si había cambios). */
    readonly closed = output<void>();

    /** Se guardaron permisos: el padre actualiza su lista y muestra el aviso. */
    readonly saved = output<{ role: RoleDetail; message: string }>();

    // --------------------------------------------------
    // CATÁLOGO DE PERMISOS
    // --------------------------------------------------

    readonly modules = signal<PermissionModule[]>([]);
    readonly modulesLoading = signal(false);
    readonly modulesError = signal<string | null>(null);

    readonly totalPermissions = computed(() =>
        this.modules().reduce((sum, m) => sum + m.permissions.length, 0),
    );

    // --------------------------------------------------
    // ROL + MATRIZ DE PERMISOS
    // --------------------------------------------------

    readonly selected = signal<RoleDetail | null>(null);
    readonly detailLoading = signal(false);
    readonly detailError = signal<string | null>(null);

    /** Selección actual de la matriz (puede diferir de lo guardado). */
    readonly selectedIds = signal<ReadonlySet<number>>(new Set());
    readonly savingPermissions = signal(false);
    readonly permissionsError = signal<string | null>(null);

    /** El rol superadmin se muestra pero no se edita. */
    readonly permissionsLocked = computed(() => this.selected()?.slug === SUPERADMIN_SLUG);

    readonly isDirty = computed(() => {
        const role = this.selected();
        if (!role) {
            return false;
        }

        const current = this.selectedIds();
        const saved = role.permission_ids;

        return current.size !== saved.length || saved.some((id) => !current.has(id));
    });

    readonly canSavePermissions = computed(
        () => this.isDirty() && !this.permissionsLocked() && !this.savingPermissions(),
    );

    readonly selectedCount = computed(() => this.selectedIds().size);

    /** Cambios pendientes respecto a lo guardado, para mostrar "+3 / −1". */
    readonly pendingDiff = computed(() => {
        const role = this.selected();
        if (!role) {
            return { added: 0, removed: 0 };
        }

        const saved = new Set(role.permission_ids);
        const current = this.selectedIds();

        let added = 0;
        let removed = 0;
        current.forEach((id) => !saved.has(id) && added++);
        saved.forEach((id) => !current.has(id) && removed++);

        return { added, removed };
    });

    /** Diálogo "descartar cambios" al cerrar con cambios sin guardar. */
    readonly confirmDiscardOpen = signal(false);

    // --------------------------------------------------
    // LIFECYCLE
    // --------------------------------------------------

    constructor() {
        // Cada vez que cambia el rol, se vuelve a cargar su detalle.
        effect(() => {
            const id = this.roleId();
            untracked(() => this.loadDetail(id));
        });
    }

    ngOnInit(): void {
        this.loadPermissionCatalog();
    }

    // --------------------------------------------------
    // CARGA
    // --------------------------------------------------

    loadPermissionCatalog(): void {
        this.modulesLoading.set(true);
        this.modulesError.set(null);

        this._service
            .permissions()
            .pipe(takeUntilDestroyed(this._destroyRef))
            .subscribe({
                next: (modules) => {
                    this.modules.set(modules);
                    this.modulesLoading.set(false);
                },
                error: (err) => {
                    this.modulesError.set(this.errorMessage(err, 'No se pudo cargar el catálogo de permisos.'));
                    this.modulesLoading.set(false);
                },
            });
    }

    loadDetail(id: number): void {
        this._detailSub?.unsubscribe();

        this.confirmDiscardOpen.set(false);
        this.detailLoading.set(true);
        this.detailError.set(null);
        this.permissionsError.set(null);

        this._detailSub = this._service
            .get(id)
            .pipe(takeUntilDestroyed(this._destroyRef))
            .subscribe({
                next: (detail) => {
                    this.setSelected(detail);
                    this.detailLoading.set(false);
                },
                error: (err) => {
                    this.selected.set(null);
                    this.selectedIds.set(new Set());
                    this.detailError.set(this.errorMessage(err, 'No se pudo cargar el rol.'));
                    this.detailLoading.set(false);
                },
            });
    }

    private setSelected(detail: RoleDetail): void {
        this.selected.set(detail);
        this.selectedIds.set(new Set(detail.permission_ids));
    }

    // --------------------------------------------------
    // CERRAR (con guardia de cambios sin guardar)
    // --------------------------------------------------

    close(): void {
        if (this.savingPermissions()) {
            return;
        }

        if (this.isDirty()) {
            this.confirmDiscardOpen.set(true);
            return;
        }

        this.closed.emit();
    }

    /** Confirma descartar los cambios y cierra el modal. */
    confirmDiscard(): void {
        this.confirmDiscardOpen.set(false);
        this.closed.emit();
    }

    keepEditing(): void {
        this.confirmDiscardOpen.set(false);
    }

    // --------------------------------------------------
    // MATRIZ DE PERMISOS
    // --------------------------------------------------

    isChecked(id: number): boolean {
        return this.selectedIds().has(id);
    }

    isLockedModule(module: PermissionModule): boolean {
        // Los módulos reservados no se pueden asignar a nadie más que al superadmin.
        return module.reserved || this.permissionsLocked();
    }

    /**
     * Texto a mostrar para un permiso. Se lee de forma flexible porque no sé
     * cómo se llama el campo en tu API: ajusta el orden si hace falta.
     */
    permissionLabel(permission: PermissionModule['permissions'][number]): string {
        const p = permission as unknown as { label?: string; name?: string; slug?: string };
        return p.label ?? p.name ?? p.slug ?? `#${permission.id}`;
    }

    togglePermission(id: number, module: PermissionModule): void {
        if (this.isLockedModule(module)) {
            return;
        }

        this.selectedIds.update((set) => {
            const next = new Set(set);
            next.has(id) ? next.delete(id) : next.add(id);
            return next;
        });
    }

    moduleState(module: PermissionModule): ModuleState {
        const ids = this.selectedIds();
        const checked = module.permissions.filter((p) => ids.has(p.id)).length;

        if (checked === 0) {
            return 'none';
        }
        return checked === module.permissions.length ? 'all' : 'some';
    }

    moduleCheckedCount(module: PermissionModule): number {
        const ids = this.selectedIds();
        return module.permissions.filter((p) => ids.has(p.id)).length;
    }

    toggleModule(module: PermissionModule): void {
        if (this.isLockedModule(module)) {
            return;
        }

        const everyChecked = this.moduleState(module) === 'all';

        this.selectedIds.update((set) => {
            const next = new Set(set);
            module.permissions.forEach((p) => (everyChecked ? next.delete(p.id) : next.add(p.id)));
            return next;
        });
    }

    resetPermissions(): void {
        const role = this.selected();

        if (role) {
            this.selectedIds.set(new Set(role.permission_ids));
            this.permissionsError.set(null);
        }
    }

    savePermissions(): void {
        const role = this.selected();

        if (!role || !this.canSavePermissions()) {
            return;
        }

        this.savingPermissions.set(true);
        this.permissionsError.set(null);

        this._service
            .syncPermissions(role.id, [...this.selectedIds()].sort((a, b) => a - b))
            .pipe(takeUntilDestroyed(this._destroyRef))
            .subscribe({
                next: (res) => {
                    this.savingPermissions.set(false);
                    this.setSelected(res.data);
                    this.saved.emit({ role: res.data, message: res.message });
                },
                error: (err) => {
                    this.savingPermissions.set(false);
                    this.permissionsError.set(this.errorMessage(err, 'No se pudieron guardar los permisos.'));
                },
            });
    }

    // --------------------------------------------------
    // HELPERS
    // --------------------------------------------------

    trackByModule = (_: number, m: PermissionModule): string => m.module;

    private errorMessage(err: unknown, fallback: string): string {
        return apiError(err) || fallback;
    }
}