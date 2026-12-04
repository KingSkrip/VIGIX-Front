import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

export interface TempPasswordData {
    email: string;
    password: string;
}

@Component({
    selector: 'temp-password-modal',
    standalone: true,
    imports: [MatIconModule],
    templateUrl: './temppasswordmodal.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TempPasswordModalComponent {
    // Inputs
    t = input.required<TempPasswordData>();

    // Outputs
    closed = output<void>();
    copied = output<void>();

    async copyPassword(): Promise<void> {
        try {
            await navigator.clipboard.writeText(this.t().password);
            this.copied.emit();
        } catch {
            // Sin permiso de portapapeles: no emitimos "copied"
        }
    }

    close(): void {
        this.closed.emit();
    }
}