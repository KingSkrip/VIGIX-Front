import {
    ChangeDetectionStrategy,
    Component,
    inject,
    input,
    output,
    signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { catchError, forkJoin, map, of } from 'rxjs';
import { Devicesservice } from 'app/core/auth/services/cruds/devices/devices.service';
import { apiError } from 'app/shared/Utils/http-error';
import { Device } from 'app/shared/types/Admin/Devices/Devices.types';

export type ReasonAction = 'reject' | 'revoke';

export interface DeviceReasonCompletedEvent {
    action: ReasonAction;
    message: string;
    deviceIds: number[];
}

@Component({
    selector: 'device-revoke-modal',
    standalone: true,
    imports: [FormsModule, MatIconModule],
    templateUrl: './devicerevokemodal.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: {
        '(document:keydown.escape)': 'close()',
    },
})
export class DeviceRevokeModalComponent {
    private _svc = inject(Devicesservice);

    // Inputs requeridos
    devices = input.required<Device[]>();
    action = input.required<ReasonAction>();

    // Outputs hacia el padre
    closed = output<void>();
    completed = output<DeviceReasonCompletedEvent>();

    // Estado interno
    reason = '';
    busy = signal(false);
    error = signal<string | null>(null);

    close(): void {
        if (this.busy()) return;
        this.closed.emit();
    }

    deviceTitle(d: Device): string {
        return d.name || [d.brand, d.model].filter(Boolean).join(' ') || `Dispositivo #${d.id}`;
    }

    confirm(): void {
        if (this.busy()) return;

        const targets = this.devices();
        const act = this.action();
        if (!targets.length) return;

        const trimmedReason = this.reason.trim();
        this.busy.set(true);
        this.error.set(null);

        // Caso individual
        if (targets.length === 1) {
            const device = targets[0];
            const req$ =
                act === 'reject'
                    ? this._svc.reject(device.id, trimmedReason)
                    : this._svc.revoke(device.id, trimmedReason);

            req$.subscribe({
                next: () => {
                    this.busy.set(false);
                    this.completed.emit({
                        action: act,
                        message:
                            act === 'reject'
                                ? 'Dispositivo rechazado.'
                                : 'Dispositivo revocado.',
                        deviceIds: [device.id],
                    });
                },
                error: (e) => {
                    this.busy.set(false);
                    this.error.set(apiError(e));
                },
            });
            return;
        }

        // Caso en lote (masivo)
        const doneLabel = act === 'reject' ? 'rechazado' : 'revocado';

        forkJoin(
            targets.map((d) => {
                const req$ =
                    act === 'reject'
                        ? this._svc.reject(d.id, trimmedReason)
                        : this._svc.revoke(d.id, trimmedReason);

                return req$.pipe(
                    map(() => true),
                    catchError(() => of(false)),
                );
            }),
        ).subscribe((results) => {
            const ok = results.filter(Boolean).length;
            const failed = results.length - ok;
            const s = ok === 1 ? '' : 's';

            this.busy.set(false);
            this.completed.emit({
                action: act,
                message: failed
                    ? `${ok} ${doneLabel}${s} · ${failed} con error`
                    : `${ok} dispositivo${s} ${doneLabel}${s}`,
                deviceIds: targets.map((d) => d.id),
            });
        });
    }
}