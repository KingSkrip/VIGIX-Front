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
import { apiError } from 'app/shared/Utils/http-error';
import { ApiError } from 'app/shared/types/common/common.types';
import {
    QrPoint,
    QrPointPayload,
    QRPointService,
    QrPointUpdatePayload,
    QrPointWingOption,
    QrTokenResponse,
} from 'app/core/auth/services/qrpoint/qrpoint.service';
import { QrPointForm } from 'app/shared/types/qrpoint/qrpoint.type';

const GEOFENCE_RADIUS_M = 2;

const emptyForm = (): QrPointForm => ({
    wing_id: null,
    name: '',
    code: '',
    description: '',
    sequence_number: '',
    latitude: '',
    longitude: '',
    geofence_radius: '',
    reason: '',
    is_active: true,
});

/** Lo que el hijo le avisa al padre cuando se guardó. */
export type QrPointFormSaved =
    | { mode: 'create'; res: QrTokenResponse }
    | { mode: 'update'; res: { message: string } };

@Component({
    selector: 'qrpoint-forms-modal',
    standalone: true,
    imports: [FormsModule, MatIconModule],
    templateUrl: './formsqrpointmodal.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: 'contents' },
})
export class FormsQRPointComponent implements OnInit {
    private readonly _service = inject(QRPointService);
    private readonly _destroyRef = inject(DestroyRef);

    // ---------- Inputs / Outputs ----------
    /** null = crear, con valor = editar. */
    readonly point = input<QrPoint | null>(null);
    readonly wings = input<QrPointWingOption[]>([]);
    /** Ala preseleccionada al crear. */
    readonly defaultWingId = input<number | null>(null);

    readonly closed = output<void>();
    readonly saved = output<QrPointFormSaved>();

    // ---------- Estado ----------
    readonly isEditing = computed(() => this.point() !== null);
    readonly form = signal<QrPointForm>(emptyForm());
    readonly saving = signal(false);
    readonly formError = signal<string | null>(null);
    readonly fieldErrors = signal<Record<string, string[]>>({});
    readonly locating = signal(false);
    readonly locationAccuracy = signal<number | null>(null);

    /** Errores que se pueden detectar antes de llamar al API. */
    readonly clientErrors = computed<Record<string, string>>(() => {
        const f = this.form();
        const errors: Record<string, string> = {};

        if (f.wing_id === null) {
            errors['wing_id'] = 'Elige un ala.';
        }
        if (!f.name.trim()) {
            errors['name'] = 'El nombre es obligatorio.';
        }
        if (f.latitude.trim() === '' || f.longitude.trim() === '') {
            errors['latitude'] = 'Párate en el punto y captura la ubicación.';
        }

        return errors;
    });

    readonly canSave = computed(
        () => Object.keys(this.clientErrors()).length === 0 && !this.saving() && !this.locating(),
    );

    // ---------- Lifecycle ----------
    ngOnInit(): void {
        const p = this.point();

        if (p) {
            this.form.set({
                ...emptyForm(),
                wing_id: p.wing.id,
                name: p.name,
                description: p.description ?? '',
                latitude: p.latitude !== null ? String(p.latitude) : '',
                longitude: p.longitude !== null ? String(p.longitude) : '',
                is_active: p.is_active,
            });
        } else {
            this.form.set({ ...emptyForm(), wing_id: this.defaultWingId() });
            this.captureLocation();
        }
    }

    // ---------- Formulario ----------
    closeForm(): void {
        if (this.saving()) {
            return;
        }
        this.closed.emit();
    }

    patchForm<K extends keyof QrPointForm>(key: K, value: QrPointForm[K]): void {
        this.form.update((f) => ({ ...f, [key]: value }));

        if (this.fieldErrors()[key]) {
            this.fieldErrors.update(({ [key]: _removed, ...rest }) => rest);
        }
    }

    /** Error del servidor primero; si no hay, el de validación local. */
    fieldError(key: keyof QrPointForm): string | null {
        return this.fieldErrors()[key]?.[0] ?? this.clientErrors()[key] ?? null;
    }

    /** Usa la ubicación actual del navegador para llenar latitud y longitud. */
    captureLocation(): void {
        if (!navigator.geolocation) {
            this.formError.set('Este navegador no permite obtener la ubicación.');
            return;
        }

        this.locating.set(true);
        this.formError.set(null);

        navigator.geolocation.getCurrentPosition(
            (pos) => {
                this.form.update((f) => ({
                    ...f,
                    latitude: pos.coords.latitude.toFixed(7),
                    longitude: pos.coords.longitude.toFixed(7),
                }));
                this.locationAccuracy.set(Math.round(pos.coords.accuracy));
                this.locating.set(false);
            },
            () => {
                this.locating.set(false);
                this.formError.set('No se pudo obtener tu ubicación. Revisa los permisos del navegador.');
            },
            { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
        );
    }

    save(): void {
        if (!this.canSave()) {
            return;
        }

        this.saving.set(true);
        this.resetFormErrors();

        const current = this.point();

        if (current) {
            this._service
                .update(current.id, this.toUpdatePayload())
                .pipe(takeUntilDestroyed(this._destroyRef))
                .subscribe({
                    next: (res) => {
                        this.saving.set(false);
                        this.saved.emit({ mode: 'update', res });
                    },
                    error: (err: HttpErrorResponse) => this.handleSaveError(err),
                });
        } else {
            this._service
                .create(this.toCreatePayload())
                .pipe(takeUntilDestroyed(this._destroyRef))
                .subscribe({
                    next: (res) => {
                        this.saving.set(false);
                        this.saved.emit({ mode: 'create', res: res as QrTokenResponse });
                    },
                    error: (err: HttpErrorResponse) => this.handleSaveError(err),
                });
        }
    }

    // ---------- Helpers privados ----------
    private handleSaveError(err: HttpErrorResponse): void {
        this.saving.set(false);

        const body = err.error as ApiError | null;
        if (err.status === 422 && body?.errors) {
            this.fieldErrors.set(body.errors);
        }

        this.formError.set(apiError(err) || 'No se pudo guardar el punto QR.');
    }

    private toCreatePayload(): QrPointPayload {
        const f = this.form();
        const payload: QrPointPayload = {
            wing_id: f.wing_id as number,
            name: f.name.trim(),
            description: f.description.trim() || null,
            is_active: f.is_active,
        };

        this.applyGeo(payload, f);
        return payload;
    }

    private toUpdatePayload(): QrPointUpdatePayload {
        const f = this.form();
        const payload: QrPointUpdatePayload = {
            wing_id: f.wing_id as number,
            name: f.name.trim(),
            description: f.description.trim() || null,
            reason: f.reason.trim() || null,
        };

        this.applyGeo(payload, f);
        return payload;
    }

    private applyGeo(payload: Partial<QrPointPayload>, f: QrPointForm): void {
        payload.latitude = Number(f.latitude);
        payload.longitude = Number(f.longitude);
        payload.geofence_radius = GEOFENCE_RADIUS_M;
    }

    private resetFormErrors(): void {
        this.formError.set(null);
        this.fieldErrors.set({});
    }
}