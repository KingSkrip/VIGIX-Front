import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    inject,
    input,
    output,
    signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { apiError } from 'app/shared/Utils/http-error';
import { QrPoint, QRPointService, QrTokenResponse } from 'app/core/auth/services/qrpoint/qrpoint.service';

/** Acción pendiente de confirmar que lleva motivo opcional. */
export type ReasonAction =
    | { type: 'status'; point: QrPoint; isActive: boolean }
    | { type: 'regenerate'; point: QrPoint }
    | { type: 'delete'; point: QrPoint };

/** Resultado que el hijo le entrega al padre cuando la acción terminó bien. */
export type QrPointActionDone =
    | { type: 'status'; res: { data: QrPoint; message: string } }
    | { type: 'regenerate'; res: QrTokenResponse }
    | { type: 'delete'; res: { message: string } };

@Component({
    selector: 'qrpoint-qr-modal',
    standalone: true,
    imports: [FormsModule],
    templateUrl: './qrpointmodal.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: 'contents' },
})
export class QRQRPointComponent {
    private readonly _service = inject(QRPointService);
    private readonly _destroyRef = inject(DestroyRef);

    // ---------- Inputs / Outputs ----------
    readonly action = input.required<ReasonAction>();

    readonly closed = output<void>();
    readonly done = output<QrPointActionDone>();
    /** Para que el padre marque la fila como ocupada mientras corre. */
    readonly busy = output<{ id: number; busy: boolean }>();

    // ---------- Estado ----------
    readonly actionReason = signal('');
    readonly actionError = signal<string | null>(null);
    readonly actionRunning = signal(false);

    // ---------- Acciones ----------
    cancelAction(): void {
        if (this.actionRunning()) {
            return;
        }
        this.closed.emit();
    }

    confirmAction(): void {
        const action = this.action();

        if (this.actionRunning()) {
            return;
        }

        const reason = this.actionReason().trim() || undefined;
        const id = action.point.id;

        this.actionRunning.set(true);
        this.actionError.set(null);
        this.busy.emit({ id, busy: true });

        const finish = () => {
            this.actionRunning.set(false);
            this.busy.emit({ id, busy: false });
        };

        const fail = (err: unknown, fallback: string) => {
            finish();
            this.actionError.set(apiError(err) || fallback);
        };

        switch (action.type) {
            case 'status':
                this._service
                    .setStatus(id, action.isActive, reason)
                    .pipe(takeUntilDestroyed(this._destroyRef))
                    .subscribe({
                        next: (res) => {
                            finish();
                            this.done.emit({ type: 'status', res });
                        },
                        error: (err) => fail(err, 'No se pudo cambiar el estatus.'),
                    });
                break;

            case 'regenerate':
                this._service
                    .regenerate(id, reason)
                    .pipe(takeUntilDestroyed(this._destroyRef))
                    .subscribe({
                        next: (res) => {
                            finish();
                            this.done.emit({ type: 'regenerate', res });
                        },
                        error: (err) => fail(err, 'No se pudo regenerar el QR.'),
                    });
                break;

            case 'delete':
                this._service
                    .delete(id)
                    .pipe(takeUntilDestroyed(this._destroyRef))
                    .subscribe({
                        next: (res) => {
                            finish();
                            this.done.emit({ type: 'delete', res });
                        },
                        error: (err) => fail(err, 'No se pudo eliminar el punto QR.'),
                    });
                break;
        }
    }

    actionTitle(action: ReasonAction): string {
        switch (action.type) {
            case 'status':
                return action.isActive ? 'Activar punto QR' : 'Desactivar punto QR';
            case 'regenerate':
                return 'Regenerar código QR';
            case 'delete':
                return 'Eliminar punto QR';
        }
    }

    actionDescription(action: ReasonAction): string {
        const name = action.point.name;

        switch (action.type) {
            case 'status':
                return action.isActive
                    ? `“${name}” volverá a aceptar escaneos.`
                    : `“${name}” dejará de aceptar escaneos.`;
            case 'regenerate':
                return `El QR impreso de “${name}” dejará de funcionar. Tendrás que imprimir el nuevo.`;
            case 'delete':
                return `“${name}” se eliminará. Su código seguirá reservado en el ala.`;
        }
    }
}