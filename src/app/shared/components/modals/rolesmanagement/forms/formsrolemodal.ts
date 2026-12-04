import { HttpErrorResponse } from '@angular/common/http';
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
import { Role, RoleDetail, RolePayload, RoleService } from 'app/core/auth/services/role/role.service';
import { apiError } from 'app/shared/Utils/http-error';
import { ApiError } from 'app/shared/types/common/common.types';
import { RoleForm } from 'app/shared/types/role/role.type';

const emptyForm = (): RoleForm => ({ name: '', description: '', is_active: true });

@Component({
    selector: 'role-forms-modal',
    standalone: true,
    imports: [FormsModule, MatIconModule],
    templateUrl: './formsrolemodal.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: {},
})
export class FormsRoleComponent implements OnInit {
    private readonly _service = inject(RoleService);
    private readonly _destroyRef = inject(DestroyRef);

    // --------------------------------------------------
    // INPUTS / OUTPUTS
    // --------------------------------------------------

    /** Rol a editar. Si es null, el modal es para crear uno nuevo. */
    readonly role = input<Role | null>(null);

    /** El usuario cerró el modal sin guardar. */
    readonly closed = output<void>();

    /** Se guardó el rol. `created` indica si era nuevo (el padre abre sus permisos). */
    readonly saved = output<{ role: RoleDetail; message: string; created: boolean }>();

    // --------------------------------------------------
    // ESTADO DEL FORMULARIO
    // --------------------------------------------------

    readonly form = signal<RoleForm>(emptyForm());
    readonly saving = signal(false);
    readonly formError = signal<string | null>(null);
    readonly fieldErrors = signal<Record<string, string[]>>({});

    readonly isEditing = computed(() => this.role() !== null);
    /** Roles del sistema: solo se edita la descripción. */
    readonly editingSystem = computed(() => this.role()?.is_system ?? false);
    readonly canSave = computed(() => this.form().name.trim().length > 0 && !this.saving());

    // --------------------------------------------------
    // LIFECYCLE
    // --------------------------------------------------

    ngOnInit(): void {
        const role = this.role();

        this.form.set(
            role
                ? {
                      name: role.name,
                      description: role.description ?? '',
                      is_active: role.is_active,
                  }
                : emptyForm(),
        );
        this.resetFormErrors();
    }

    // --------------------------------------------------
    // ACCIONES
    // --------------------------------------------------

    closeForm(): void {
        if (this.saving()) {
            return;
        }

        this.closed.emit();
    }

    patchForm<K extends keyof RoleForm>(key: K, value: RoleForm[K]): void {
        this.form.update((f) => ({ ...f, [key]: value }));

        if (this.fieldErrors()[key]) {
            this.fieldErrors.update(({ [key]: _removed, ...rest }) => rest);
        }
    }

    fieldError(key: keyof RoleForm): string | null {
        return this.fieldErrors()[key]?.[0] ?? null;
    }

    save(): void {
        if (!this.canSave()) {
            return;
        }

        this.saving.set(true);
        this.resetFormErrors();

        const current = this.role();
        const request$ = current
            ? this._service.update(current.id, this.toUpdatePayload(current))
            : this._service.create(this.toCreatePayload());

        request$.pipe(takeUntilDestroyed(this._destroyRef)).subscribe({
            next: (res) => {
                this.saving.set(false);
                this.saved.emit({ role: res.data, message: res.message, created: !current });
            },
            error: (err: HttpErrorResponse) => {
                this.saving.set(false);

                const body = err.error as ApiError | null;
                if (err.status === 422 && body?.errors) {
                    this.fieldErrors.set(body.errors);
                }

                this.formError.set(apiError(err) || 'No se pudo guardar el rol.');
            },
        });
    }

    // --------------------------------------------------
    // HELPERS
    // --------------------------------------------------

    /** Roles del sistema: solo se edita la descripción. */
    private toUpdatePayload(role: Role): Partial<RolePayload> {
        const f = this.form();
        const description = f.description.trim() || null;

        if (role.is_system) {
            return { description };
        }

        return { name: f.name.trim(), description, is_active: f.is_active };
    }

    private toCreatePayload(): RolePayload {
        const f = this.form();

        return {
            name: f.name.trim(),
            description: f.description.trim() || null,
            is_active: f.is_active,
        };
    }

    private resetFormErrors(): void {
        this.formError.set(null);
        this.fieldErrors.set({});
    }
}