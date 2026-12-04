import { ChangeDetectionStrategy, Component, input, Input, output } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { Company } from 'app/core/auth/services/company/company.service';

@Component({
    selector: 'company-delete-modal',
    standalone: true,
    imports: [MatIconModule],
    templateUrl: './deletecompanymodal.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DeleteCompanyComponent {
    /** Empresa a eliminar (el template la usa como `t`). */
    @Input({ required: true }) t!: Company;

    /** Mensaje de error / motivo de bloqueo que viene del padre. */
    readonly deleteError = input<string | null>(null);

    /** true mientras hay una petición en curso para esta empresa. */
    readonly busy = input(false);

    readonly closed = output<void>();
    readonly confirmed = output<void>();

    isBusy(_id: number): boolean {
        return this.busy();
    }

    cancelDelete(): void {
        if (this.busy()) {
            return;
        }
        this.closed.emit();
    }

    confirmDelete(): void {
        if (this.busy() || this.deleteError()) {
            return;
        }
        this.confirmed.emit();
    }
}