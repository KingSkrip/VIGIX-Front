import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { Userservice } from 'app/core/auth/services/cruds/users/users.service';
import { apiError } from 'app/shared/Utils/http-error';
import { AdminUser, UserCatalogs } from 'app/shared/types/Admin/Users/Users.types';

export type UserSavedEvent =
    | { mode: 'update' }
    | { mode: 'create'; email: string; password: string };

@Component({
    selector: 'user-form-modal',
    standalone: true,
    imports: [ReactiveFormsModule, MatIconModule],
    templateUrl: './userformmodal.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: {
        '(document:keydown.escape)': 'closeForm()',
    },
})
export class UserFormModalComponent implements OnInit {
    private _svc = inject(Userservice);
    private _fb = inject(FormBuilder);
    user = input<AdminUser | null>(null);
    catalogs = input.required<UserCatalogs>();
    closed = output<void>();
    saved = output<UserSavedEvent>();
    editingId = computed(() => this.user()?.id ?? null);
    saving = signal(false);
    formError = signal<string | null>(null);
    form = this._fb.group({
        company_id: this._fb.control<number | null>(null),
        employee_number: [''],
        name: ['', [Validators.required, Validators.maxLength(150)]],
        last_name: [''],
        email: ['', [Validators.required, Validators.email]],
        phone: [''],
        role_id: this._fb.control<number | null>(null, Validators.required),
        subrole_id: this._fb.control<number | null>(null),
    });

    get showCompanySelect(): boolean {
        return this.catalogs().companies.length > 1;
    }

    ngOnInit(): void {
        const u = this.user();

        if (!u) {
            this.form.reset({ company_id: this._defaultCompany() });
            return;
        }

        this.form.reset({
            company_id: u.company?.id ?? this._defaultCompany(),
            employee_number: u.employee_number ?? '',
            name: u.name,
            last_name: u.last_name ?? '',
            email: u.email,
            phone: u.phone ?? '',
            role_id: u.role?.id ?? null,
            subrole_id: u.subrole?.id ?? null,
        });
    }

    closeForm(): void {
        if (this.saving()) return;
        this.closed.emit();
    }

    save(): void {
        if (this.form.invalid) {
            this.form.markAllAsTouched();
            return;
        }

        const v = this.form.getRawValue();
        const payload = {
            company_id: v.company_id,
            employee_number: v.employee_number || null,
            name: v.name!,
            last_name: v.last_name || null,
            email: v.email!,
            phone: v.phone || null,
            role_id: Number(v.role_id),
            subrole_id: v.subrole_id ? Number(v.subrole_id) : null,
        };

        this.saving.set(true);
        this.formError.set(null);

        const id = this.editingId();

        if (id) {
            this._svc.update(id, payload).subscribe({
                next: () => this._done({ mode: 'update' }),
                error: (e) => this._fail(e),
            });
        } else {
            this._svc.create(payload).subscribe({
                next: ({ user, temporaryPassword }) =>
                    this._done({ mode: 'create', email: user.email, password: temporaryPassword }),
                error: (e) => this._fail(e),
            });
        }
    }

    private _done(event: UserSavedEvent): void {
        this.saving.set(false);
        this.saved.emit(event);
    }

    private _fail(e: unknown): void {
        this.saving.set(false);
        this.formError.set(apiError(e));
    }

    private _defaultCompany(): number | null {
        const companies = this.catalogs().companies;
        return companies.length === 1 ? companies[0].id : null;
    }
}