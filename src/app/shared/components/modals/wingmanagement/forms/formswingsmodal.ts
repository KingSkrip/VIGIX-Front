import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, input, OnInit, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { Company } from 'app/core/auth/services/company/company.service';
import { Wing, WingPayload, WingService, WingUpdatePayload } from 'app/core/auth/services/wing/wing.service';
import { apiError } from 'app/shared/Utils/http-error';
import { ApiError } from 'app/shared/types/common/common.types';
import { WingForm } from 'app/shared/types/wing/wing.type';

const emptyForm = (): WingForm => ({
    company_id: null,
    name: '',
    code: '',
    description: '',
    location_description: '',
    is_active: true,
});

const CODE_PATTERN = /^[A-Za-z0-9_-]+$/;

@Component({
    selector: 'wings-forms-modal',
    standalone: true,
    imports: [FormsModule, MatIconModule],
    templateUrl: './formswingsmodal.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: {
        // Escape cierra el modal (si no se está guardando)
        '(document:keydown.escape)': 'closeForm()',
    },
})
export class FormsWingsComponent implements OnInit {
    private readonly _service = inject(WingService);
    private readonly _destroyRef = inject(DestroyRef);

    // --------------------------------------------------
    // INPUTS (los controla el padre)
    // --------------------------------------------------

    /** Ala a editar. null = modo crear. */
    readonly wing = input<Wing | null>(null);

    /** Empresas en alcance (el padre ya las carga). */
    readonly companies = input<Company[]>([]);

    /** Empresa preseleccionada al crear (ej. el filtro activo del listado). */
    readonly defaultCompanyId = input<number | null>(null);

    // --------------------------------------------------
    // OUTPUTS (eventos hacia el padre)
    // --------------------------------------------------

    /** Se guardó con éxito; emite el mensaje del API. El padre muestra el aviso y recarga. */
    readonly saved = output<string>();

    /** El usuario cerró el modal sin guardar. */
    readonly closed = output<void>();

    // --------------------------------------------------
    // ESTADO
    // --------------------------------------------------

    readonly form = signal<WingForm>(emptyForm());
    readonly saving = signal(false);
    readonly formError = signal<string | null>(null);
    readonly fieldErrors = signal<Record<string, string[]>>({});

    readonly isEditing = computed(() => this.wing() !== null);

    /** Con una sola empresa en alcance no se muestra select: se usa esa. */
    readonly showCompanySelect = computed(() => this.companies().length > 1);

    /** Validación local, igual a la del API. */
    readonly clientErrors = computed<Record<string, string>>(() => {
        const f = this.form();
        const errors: Record<string, string> = {};

        if (!f.name.trim()) {
            errors['name'] = 'El nombre es obligatorio.';
        }

        const code = f.code.trim();
        if (!code) {
            errors['code'] = 'El código es obligatorio.';
        } else if (!CODE_PATTERN.test(code)) {
            errors['code'] = 'Solo letras, números, guion y guion bajo.';
        }

        // Con varias empresas en alcance (superadmin) hay que elegir una al crear.
        if (!this.isEditing() && this.showCompanySelect() && f.company_id === null) {
            errors['company_id'] = 'Elige una empresa.';
        }

        return errors;
    });

    readonly canSave = computed(() => Object.keys(this.clientErrors()).length === 0 && !this.saving());

    // --------------------------------------------------
    // LIFECYCLE
    // --------------------------------------------------

    /** Precarga el formulario según sea crear o editar. */
    ngOnInit(): void {
        const wing = this.wing();

        if (wing) {
            this.form.set({
                company_id: wing.company_id,
                name: wing.name,
                code: wing.code,
                description: wing.description ?? '',
                location_description: wing.location_description ?? '',
                is_active: wing.is_active,
            });
            return;
        }

        const companies = this.companies();

        this.form.set({
            ...emptyForm(),
            // Una sola empresa: se usa. Varias: se respeta la que mande el padre.
            company_id: companies.length === 1 ? companies[0].id : this.defaultCompanyId(),
        });
    }

    // --------------------------------------------------
    // FORMULARIO
    // --------------------------------------------------

    patchForm<K extends keyof WingForm>(key: K, value: WingForm[K]): void {
        // El API guarda el código en mayúsculas: se refleja desde que se escribe.
        const next = key === 'code' ? ((value as string).toUpperCase() as WingForm[K]) : value;

        this.form.update((f) => ({ ...f, [key]: next }));

        if (this.fieldErrors()[key]) {
            this.fieldErrors.update(({ [key]: _removed, ...rest }) => rest);
        }
    }

    /** Error del servidor primero; si no hay, el de validación local. */
    fieldError(key: keyof WingForm): string | null {
        return this.fieldErrors()[key]?.[0] ?? this.clientErrors()[key] ?? null;
    }

    // --------------------------------------------------
    // ACCIONES
    // --------------------------------------------------

    save(): void {
        if (!this.canSave()) {
            return;
        }

        this.saving.set(true);
        this.resetFormErrors();

        const current = this.wing();
        const request$ = current
            ? this._service.update(current.id, this.toUpdatePayload())
            : this._service.create(this.toCreatePayload());

        request$.pipe(takeUntilDestroyed(this._destroyRef)).subscribe({
            next: (res) => {
                this.saving.set(false);
                this.saved.emit(res.message);
            },
            error: (err: HttpErrorResponse) => {
                this.saving.set(false);

                const body = err.error as ApiError | null;
                if (err.status === 422 && body?.errors) {
                    this.fieldErrors.set(body.errors);
                }

                this.formError.set(apiError(err) || 'No se pudo guardar el ala.');
            },
        });
    }

    closeForm(): void {
        if (this.saving()) {
            return;
        }

        this.closed.emit();
    }

    // --------------------------------------------------
    // HELPERS
    // --------------------------------------------------

    private toCreatePayload(): WingPayload {
        const f = this.form();
        const payload: WingPayload = {
            name: f.name.trim(),
            code: f.code.trim().toUpperCase(),
            description: f.description.trim() || null,
            location_description: f.location_description.trim() || null,
            is_active: f.is_active,
        };

        // Superadmin: obligatorio. Los demás lo ignoran, así que no estorba mandarlo.
        if (f.company_id !== null) {
            payload.company_id = f.company_id;
        }

        return payload;
    }

    /** En edición no va company_id ni is_active (este último se cambia con setStatus). */
    private toUpdatePayload(): WingUpdatePayload {
        const f = this.form();

        return {
            name: f.name.trim(),
            code: f.code.trim().toUpperCase(),
            description: f.description.trim() || null,
            location_description: f.location_description.trim() || null,
        };
    }

    private resetFormErrors(): void {
        this.formError.set(null);
        this.fieldErrors.set({});
    }
}