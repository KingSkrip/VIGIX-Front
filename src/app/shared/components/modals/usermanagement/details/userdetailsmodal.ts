import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { DeviceStatus } from 'app/shared/types/Admin/Devices/Devices.types';
import { AdminUser, AdminUserDetail } from 'app/shared/types/Admin/Users/Users.types';
import { UserConfirmModalComponent } from '../../../common/confirm/userconfirmmodal';

@Component({
    selector: 'user-detail-modal',
    standalone: true,
    imports: [DatePipe, MatIconModule, UserConfirmModalComponent],
    templateUrl: './userdetailsmodal.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: {
        '(document:keydown.escape)': 'closeDetail()',
    },
})
export class UserDetailsModalComponent {
    // Inputs
    user = input.required<AdminUserDetail>();
    drawerLoading = input(false);
    busyId = input<number | null>(null);

    // Outputs
    closed = output<void>();
    edit = output<AdminUser>();
    toggle = output<AdminUser>();
    confirmOpen = signal(false);
    contactType = signal<'phone' | 'email' | null>(null);


    closeDetail(): void {
        this.closed.emit();
    }

    openEdit(u: AdminUser): void {
        this.edit.emit(u);
    }

    toggleStatus(u: AdminUser): void {
        this.toggle.emit(u);
    }

    statusClass(s: DeviceStatus): string {
        return {
            pending: 'bg-amber-100 text-amber-800',
            approved: 'bg-green-100 text-green-800',
            rejected: 'bg-red-100 text-red-800',
            revoked: 'bg-gray-200 text-gray-700',
        }[s];
    }





    openContactConfirm(type: 'phone' | 'email'): void {
        this.contactType.set(type);
        this.confirmOpen.set(true);
    }

    closeContactConfirm(): void {
        this.confirmOpen.set(false);
        this.contactType.set(null);
    }

    async confirmContact(): Promise<void> {
        const u = this.user();

        const value = this.contactType() === 'phone'
            ? u.phone
            : u.email;

        if (!value) return;

        try {
            await navigator.clipboard.writeText(value);
            this.closeContactConfirm();
        } catch (error) {
            console.error('No se pudo copiar el dato:', error);
        }
    }

}