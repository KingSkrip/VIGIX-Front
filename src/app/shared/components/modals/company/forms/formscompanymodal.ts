import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { CompanyForm } from 'app/shared/types/company/company.types';

export interface CompanyFormPatch {
    key: keyof CompanyForm;
    value: CompanyForm[keyof CompanyForm];
}

@Component({
    selector: 'company-forms-modal',
    standalone: true,
    imports: [FormsModule, MatIconModule],
    templateUrl: './formscompanymodal.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FormsCompanyComponent {
    /** Valores actuales del formulario (el padre es el dueño del estado). */
    readonly form = input.required<CompanyForm>();

    /** true = editando, false = creando. */
    readonly isEditing = input(false);

    readonly saving = input(false);
    readonly formError = input<string | null>(null);
    readonly fieldErrors = input<Record<string, string[]>>({});

    readonly canSave = computed(() => this.form().name.trim().length > 0 && !this.saving());

    readonly closed = output<void>();
    readonly saved = output<void>();
    readonly patched = output<CompanyFormPatch>();

    patchForm<K extends keyof CompanyForm>(key: K, value: CompanyForm[K]): void {
        this.patched.emit({ key, value });
    }

    fieldError(key: keyof CompanyForm): string | null {
        return this.fieldErrors()[key]?.[0] ?? null;
    }

    closeForm(): void {
        if (this.saving()) {
            return;
        }
        this.closed.emit();
    }

    save(): void {
        if (!this.canSave()) {
            return;
        }
        this.saved.emit();
    }
}