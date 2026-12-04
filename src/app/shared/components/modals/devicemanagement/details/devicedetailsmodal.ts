import { DatePipe, JsonPipe } from '@angular/common';
import {ChangeDetectionStrategy,Component,effect,inject,input,output,signal,} from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { Devicesservice } from 'app/core/auth/services/cruds/devices/devices.service';
import { apiError } from 'app/shared/Utils/http-error';
import {Device,DeviceDetail,DeviceDetailActionEvent,DeviceStatus,} from 'app/shared/types/Admin/Devices/Devices.types';
import { ReasonAction } from '../revoke/devicerevokemodal';

@Component({
    selector: 'device-detail-modal',
    standalone: true,
    imports: [DatePipe, MatIconModule],
    templateUrl: './devicedetailsmodal.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: {
        '(document:keydown.escape)': 'closeDetail()',
    },
})
export class DeviceDetailsModalComponent {
    private _svc = inject(Devicesservice);

    device = input.required<Device>();
    closed = output<void>();
    approved = output<DeviceDetailActionEvent>();
    reasonRequested = output<{ device: Device; action: ReasonAction }>();
    loadFailed = output<string>();

    // Estado interno
    detail = signal<DeviceDetail | null>(null);
    drawerLoading = signal(false);
    busy = signal(false);
    error = signal<string | null>(null);
    historyOpen = signal(false);

    constructor() {
        // Cada vez que cambia `device()`, inicializa con el dato base y carga el detalle completo
        effect((onCleanup) => {
            const base = this.device();
            this.detail.set({
                ...base,
                metadata: null,
                credentials: [],
                recent_attempts: [],
            });
            this.drawerLoading.set(true);
            this.error.set(null);
            this.historyOpen.set(false);

            const sub = this._svc.get(base.id).subscribe({
                next: (full) => {
                    this.detail.set(full);
                    this.drawerLoading.set(false);
                },
                error: (e) => {
                    this.drawerLoading.set(false);
                    const msg = apiError(e);
                    this.error.set(msg);
                    this.loadFailed.emit(msg);
                },
            });

            onCleanup(() => sub.unsubscribe());
        });
    }

    closeDetail(): void {
        if (this.busy()) return;
        this.closed.emit();
    }

    approve(d: Device): void {
        if (this.busy()) return;
        this.busy.set(true);
        this.error.set(null);

        this._svc.approve(d.id).subscribe({
            next: () => {
                this.busy.set(false);
                this.approved.emit({
                    action: 'approve',
                    device: d,
                    message: 'Dispositivo aprobado.',
                });
            },
            error: (e) => {
                this.busy.set(false);
                const msg = apiError(e);
                this.error.set(msg);
                this.loadFailed.emit(msg);
            },
        });
    }

    askReason(d: Device, action: ReasonAction): void {
        if (this.busy()) return;
        this.reasonRequested.emit({ device: d, action });
    }

    deviceTitle(d: Pick<Device, 'id' | 'name' | 'brand' | 'model'>): string {
        return d.name || [d.brand, d.model].filter(Boolean).join(' ') || `Dispositivo #${d.id}`;
    }

    statusLabel(s: DeviceStatus): string {
        return {
            pending: 'Pendiente',
            approved: 'Aprobado',
            rejected: 'Rechazado',
            revoked: 'Revocado',
        }[s];
    }

    statusClass(s: DeviceStatus): string {
        return {
            pending: 'bg-amber-100 text-amber-800',
            approved: 'bg-green-100 text-green-800',
            rejected: 'bg-red-100 text-red-800',
            revoked: 'bg-gray-200 text-gray-700',
        }[s];
    }
}