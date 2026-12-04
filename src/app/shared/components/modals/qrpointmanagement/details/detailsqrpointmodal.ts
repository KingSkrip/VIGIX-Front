import { DatePipe } from '@angular/common';
import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    inject,
    input,
    OnInit,
    output,
    signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { apiError } from 'app/shared/Utils/http-error';
import { QrPoint, QrPointDetail, QRPointService } from 'app/core/auth/services/qrpoint/qrpoint.service';

@Component({
    selector: 'qrpoint-details-modal',
    standalone: true,
    imports: [DatePipe, MatIconModule],
    templateUrl: './detailsqrpointmodal.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: 'contents' },
})
export class DetailsQRPointComponent implements OnInit {
    private readonly _service = inject(QRPointService);
    private readonly _destroyRef = inject(DestroyRef);

    // ---------- Inputs / Outputs ----------
    readonly point = input.required<QrPoint>();
    readonly closed = output<void>();

    // ---------- Estado ----------
    readonly detail = signal<QrPointDetail | null>(null);
    readonly detailLoading = signal(false);
    readonly detailError = signal<string | null>(null);

    // ---------- Lifecycle ----------
    ngOnInit(): void {
        this.loadDetail();
    }

    // ---------- Carga ----------
    loadDetail(): void {
        this.detail.set(null);
        this.detailError.set(null);
        this.detailLoading.set(true);

        this._service
            .get(this.point().id)
            .pipe(takeUntilDestroyed(this._destroyRef))
            .subscribe({
                next: (d) => {
                    this.detail.set(d);
                    this.detailLoading.set(false);
                },
                error: (err) => {
                    this.detailError.set(apiError(err) || 'No se pudo cargar el detalle.');
                    this.detailLoading.set(false);
                },
            });
    }

    closeDetail(): void {
        this.closed.emit();
    }

    // ---------- Historial ----------
    historyLabel(action: string): string {
        const labels: Record<string, string> = {
            created: 'Alta',
            updated: 'Edición',
            deactivated: 'Desactivado',
            reactivated: 'Reactivado',
            token_regenerated: 'QR regenerado',
            deleted: 'Eliminado',
        };
        return labels[action] ?? action;
    }

    /** Campos que cambiaron en un movimiento, listos para mostrar. */
    historyChanges(item: { old_values: Record<string, unknown> | null; new_values: Record<string, unknown> | null }): {
        field: string;
        from: string;
        to: string;
    }[] {
        const keys = new Set([...Object.keys(item.old_values ?? {}), ...Object.keys(item.new_values ?? {})]);

        return [...keys].map((field) => ({
            field,
            from: this.display(item.old_values?.[field]),
            to: this.display(item.new_values?.[field]),
        }));
    }

    private display(value: unknown): string {
        if (value === null || value === undefined || value === '') {
            return '—';
        }
        if (typeof value === 'boolean') {
            return value ? 'Sí' : 'No';
        }
        return String(value);
    }
}