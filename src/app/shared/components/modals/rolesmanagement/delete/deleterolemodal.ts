import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Role, RoleService } from 'app/core/auth/services/role/role.service';
import { apiError } from 'app/shared/Utils/http-error';

@Component({
    selector: 'role-delete-modal',
    standalone: true,
    templateUrl: './deleterolemodal.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DeleteRoleComponent {
    private readonly _service = inject(RoleService);
    private readonly _destroyRef = inject(DestroyRef);

    /** Rol a eliminar. */
    readonly role = input.required<Role>();

    /** El usuario canceló / cerró el modal. */
    readonly cancelled = output<void>();

    /** El rol se eliminó en el API. El padre actualiza su lista. */
    readonly deleted = output<{ id: number; message: string }>();

    readonly deleting = signal(false);
    private readonly apiErrorMsg = signal<string | null>(null);

    /** Explica por qué no se puede eliminar (el API igual lo valida con 422). */
    readonly blockedReason = computed<string | null>(() => {
        const role = this.role();

        if (role.is_system) {
            return 'Los roles del sistema no se pueden eliminar.';
        }
        if (role.users_count > 0) {
            return `Tiene ${role.users_count} usuario(s) asignado(s).`;
        }
        return null;
    });

    /** Error del API (si lo hubo) o motivo de bloqueo. */
    readonly deleteError = computed(() => this.apiErrorMsg() ?? this.blockedReason());

    cancel(): void {
        if (this.deleting()) {
            return;
        }

        this.cancelled.emit();
    }

    confirm(): void {
        if (this.deleting() || this.blockedReason()) {
            return;
        }

        const target = this.role();

        this.deleting.set(true);
        this.apiErrorMsg.set(null);

        this._service
            .delete(target.id)
            .pipe(takeUntilDestroyed(this._destroyRef))
            .subscribe({
                next: (res) => {
                    this.deleting.set(false);
                    this.deleted.emit({ id: target.id, message: res.message });
                },
                error: (err) => {
                    this.deleting.set(false);
                    this.apiErrorMsg.set(apiError(err) || 'No se pudo eliminar el rol.');
                },
            });
    }
}