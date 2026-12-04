import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { Wing } from 'app/core/auth/services/wing/wing.service';

@Component({
    selector: 'wings-delete-modal',
    standalone: true,
    imports: [MatIconModule],
    templateUrl: './deletewingsmodal.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: {
        // Escape cierra el modal (si no se está eliminando)
        '(document:keydown.escape)': 'onCancel()',
    },
})
export class DeleteWingsComponent {
    // --------------------------------------------------
    // INPUTS (los controla el padre)
    // --------------------------------------------------

    /** Ala que se va a eliminar. */
    readonly wing = input.required<Wing>();

    /** true mientras el padre espera la respuesta del API. */
    readonly deleting = input(false);

    /** Error devuelto por el API al intentar eliminar. */
    readonly error = input<string | null>(null);

    // --------------------------------------------------
    // OUTPUTS (eventos hacia el padre)
    // --------------------------------------------------

    /** El usuario confirmó la eliminación. */
    readonly confirmed = output<Wing>();

    /** El usuario canceló / cerró el modal. */
    readonly cancelled = output<void>();

    // --------------------------------------------------
    // ESTADO DERIVADO
    // --------------------------------------------------

    /** Explica por qué no se puede eliminar (el API igual lo valida con 422). */
    readonly blockedReason = computed<string | null>(() => {
        const count = this.wing().qr_points_count;

        return count > 0 ? `Tiene ${count} punto(s) QR. Elimínalos primero.` : null;
    });

    /** Error del servidor primero; si no hay, el bloqueo local. */
    readonly displayError = computed(() => this.error() ?? this.blockedReason());

    readonly canConfirm = computed(() => !this.deleting() && !this.blockedReason());

    // --------------------------------------------------
    // ACCIONES
    // --------------------------------------------------

    onConfirm(): void {
        if (!this.canConfirm()) {
            return;
        }

        this.confirmed.emit(this.wing());
    }

    onCancel(): void {
        if (this.deleting()) {
            return;
        }

        this.cancelled.emit();
    }
}