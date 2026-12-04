import { ChangeDetectionStrategy, Component, DestroyRef, effect, inject, input, output, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { QrPoint, QRPointService } from 'app/core/auth/services/qrpoint/qrpoint.service';
import { Wing } from 'app/core/auth/services/wing/wing.service';
import { apiError } from 'app/shared/Utils/http-error';
import { Subscription } from 'rxjs';

@Component({
    selector: 'wings-details-modal',
    standalone: true,
    imports: [MatIconModule],
    templateUrl: './detailswingsmodal.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: {
        // Escape cierra el panel
        '(document:keydown.escape)': 'onClose()',
    },
})
export class DetailsWingsComponent {
    private readonly _qrPointService = inject(QRPointService);
    private readonly _destroyRef = inject(DestroyRef);
    private _pointsSub: Subscription | null = null;

    // --------------------------------------------------
    // INPUTS (los controla el padre)
    // --------------------------------------------------

    /** Ala de la que se muestra el detalle. */
    readonly wing = input.required<Wing>();

    /** Nombre de la empresa (el padre ya lo resuelve con companyName()). */
    readonly companyName = input<string | null>(null);

    // --------------------------------------------------
    // OUTPUTS (eventos hacia el padre)
    // --------------------------------------------------

    /** El usuario cerró el panel. */
    readonly closed = output<void>();

    /** El usuario pidió editar esta ala (el padre cierra el detalle y abre el form). */
    readonly edit = output<Wing>();

    // --------------------------------------------------
    // PUNTOS QR DEL ALA
    // --------------------------------------------------

    readonly points = signal<QrPoint[]>([]);
    readonly pointsTotal = signal(0);
    readonly loading = signal(false);
    readonly error = signal<string | null>(null);

    constructor() {
        // Cada vez que cambia el ala, se recargan sus puntos.
        effect(() => {
            const wing = this.wing();
            untracked(() => this.loadPoints(wing));
        });

        // Al destruirse el componente se cancela la petición en curso.
        this._destroyRef.onDestroy(() => this._pointsSub?.unsubscribe());
    }

    loadPoints(wing: Wing = this.wing()): void {
        // Cancela la petición anterior: evita respuestas de otra ala.
        this._pointsSub?.unsubscribe();

        this.points.set([]);
        this.pointsTotal.set(0);
        this.error.set(null);
        this.loading.set(true);

        this._pointsSub = this._qrPointService
            .list({ wing_id: wing.id, page: 1, per_page: 100 })
            .pipe(takeUntilDestroyed(this._destroyRef))
            .subscribe({
                next: (res) => {
                    this.points.set(res.data);
                    this.pointsTotal.set(res.total);
                    this.loading.set(false);
                },
                error: (err) => {
                    this.error.set(apiError(err) || 'No se pudieron cargar los puntos QR.');
                    this.loading.set(false);
                },
            });
    }

    pointMapsUrl(point: QrPoint): string | null {
        return point.latitude !== null && point.longitude !== null
            ? `https://www.google.com/maps?q=${point.latitude},${point.longitude}`
            : null;
    }

    // --------------------------------------------------
    // ACCIONES
    // --------------------------------------------------

    onClose(): void {
        this.closed.emit();
    }

    onEdit(): void {
        this.edit.emit(this.wing());
    }
}