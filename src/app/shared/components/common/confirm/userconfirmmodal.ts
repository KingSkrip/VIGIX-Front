
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

export type ConfirmVariant = 'danger' | 'success' | 'primary';

@Component({
    selector: 'user-confirm-modal',
    standalone: true,
    imports: [MatIconModule],
    templateUrl: './userconfirmmodal.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UserConfirmModalComponent {
    // Inputs
    title = input.required<string>();
    message = input<string>('');
    confirmText = input('Confirmar');
    cancelText = input('Cancelar');
    variant = input<ConfirmVariant>('primary');
    busy = input(false);

    // Outputs
    confirmed = output<void>();
    cancelled = output<void>();

    get confirmClasses(): string {
        switch (this.variant()) {
            case 'danger':
                return 'bg-danger-500 hover:bg-danger-600';
            case 'success':
                return 'bg-success-500 hover:bg-success-600';
            default:
                return 'bg-accent-500 hover:bg-accent-600 dark:bg-primary-500 dark:hover:bg-primary-600';
        }
    }

    get iconClasses(): string {
        switch (this.variant()) {
            case 'danger':
                return 'bg-danger-500/10 text-danger-600 dark:text-danger-400';
            case 'success':
                return 'bg-success-500/10 text-success-700 dark:text-success-400';
            default:
                return 'bg-accent-500/10 text-accent-700 dark:bg-primary-500/10 dark:text-primary-400';
        }
    }

    get icon(): string {
        switch (this.variant()) {
            case 'danger':
                return 'heroicons_outline:exclamation-triangle';
            case 'success':
                return 'heroicons_outline:check-circle';
            default:
                return 'heroicons_outline:question-mark-circle';
        }
    }

    onCancel(): void {
        if (!this.busy()) this.cancelled.emit();
    }

    onConfirm(): void {
        if (!this.busy()) this.confirmed.emit();
    }
}
