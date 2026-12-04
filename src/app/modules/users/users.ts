import { DatePipe } from '@angular/common';
import {
    ChangeDetectionStrategy,
    Component,
    computed,
    effect,
    ElementRef,
    inject,
    OnInit,
    signal,
    viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { catchError, forkJoin, map, of } from 'rxjs';
import { Userservice } from 'app/core/auth/services/cruds/users/users.service';
import { apiError } from 'app/shared/Utils/http-error';
import { AdminUser, AdminUserDetail, UserCatalogs } from 'app/shared/types/Admin/Users/Users.types';
import { UserDetailsModalComponent } from 'app/shared/components/modals/usermanagement/details/userdetailsmodal';
import { UserFormModalComponent, UserSavedEvent } from 'app/shared/components/modals/usermanagement/edit-create/userformmodal';
import { TempPasswordData, TempPasswordModalComponent } from 'app/shared/components/modals/usermanagement/password-temporal/temppasswordmodal';
// Ajusta la ruta
import {
    ConfirmVariant,
    UserConfirmModalComponent,
} from 'app/shared/components/common/confirm/userconfirmmodal';

type BulkAction = 'activate' | 'deactivate';
type StatusFilter = 'active' | 'inactive' | '';

interface ConfirmState {
    title: string;
    message: string;
    confirmText: string;
    variant: ConfirmVariant;
    run: () => void;
}

@Component({
    selector: 'users-gest',
    standalone: true,
    imports: [
        DatePipe,
        FormsModule,
        MatIconModule,
        UserDetailsModalComponent,
        UserFormModalComponent,
        TempPasswordModalComponent,
        UserConfirmModalComponent,
    ],
    templateUrl: './users.html',
    styleUrl: './users.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: {
        '(document:keydown.escape)': 'onEsc()',
        '(window:popstate)': 'onPopState()',
    },
})
export class UsersComponent implements OnInit {
    private _svc = inject(Userservice);

    // ---------- Constantes ----------
    private readonly PER_PAGE = 15;
    private readonly SWIPE_TRIGGER = 80;
    private readonly LONG_PRESS_MS = 450;
    private readonly MOVE_TOLERANCE = 10;

    // ---------- Lista ----------
    users = signal<AdminUser[]>([]);
    catalogs = signal<UserCatalogs>({ roles: [], subroles: [], companies: [] });
    loading = signal(false);
    loadingMore = signal(false);
    error = signal<string | null>(null);
    busyId = signal<number | null>(null);
    page = signal(1);
    lastPage = signal(1);
    total = signal(0);

    // ---------- Filtros ----------
    filtersOpen = signal(false);
    search = '';
    filterCompany: number | null = null;
    filterRole: number | null = null;
    filterStatus: StatusFilter = '';

    // ---------- Modales ----------
    selected = signal<AdminUserDetail | null>(null);
    drawerLoading = signal(false);
    formOpen = signal(false);
    editingUser = signal<AdminUser | null>(null);
    tempPassword = signal<TempPasswordData | null>(null);

    // ---------- Confirmación (único para todo) ----------
    confirm = signal<ConfirmState | null>(null);
    confirmBusy = signal(false);

    // ---------- Móvil: sheet de acciones ----------
    sheetUser = signal<AdminUser | null>(null);

    // ---------- Móvil: selección múltiple ----------
    selectedIds = signal<Set<number>>(new Set());
    selectionMode = computed(() => this.selectedIds().size > 0);
    selectedUsers = computed(() => this.users().filter((u) => this.selectedIds().has(u.id)));
    toActivate = computed(() => this.selectedUsers().filter((u) => !u.is_active));
    toDeactivate = computed(() => this.selectedUsers().filter((u) => u.is_active));
    allSelected = computed(
        () => this.users().length > 0 && this.selectedIds().size === this.users().length,
    );

    // ---------- Móvil: swipe / pull-to-refresh ----------
    swipeId = signal<number | null>(null);
    swipeX = signal(0);
    pull = signal(0);
    refreshing = signal(false);

    // ---------- Toast ----------
    toast = signal<string | null>(null);

    // ---------- Privados ----------
    private _sentinel = viewChild<ElementRef<HTMLElement>>('sentinel');
    private _searchTimer: ReturnType<typeof setTimeout> | null = null;
    private _toastTimer: ReturnType<typeof setTimeout> | null = null;
    private _pullY: number | null = null;
    private _swipeUser: AdminUser | null = null;
    private _pressTimer: ReturnType<typeof setTimeout> | null = null;
    private _pressOrigin = { x: 0, y: 0 };
    private _longPressed = false;

    constructor() {
        effect((onCleanup) => {
            const el = this._sentinel()?.nativeElement;
            if (!el) return;
            const io = new IntersectionObserver(([e]) => e.isIntersecting && this.loadMore(), {
                rootMargin: '200px',
            });
            io.observe(el);
            onCleanup(() => io.disconnect());
        });
    }

    ngOnInit(): void {
        this._svc.catalogs().subscribe({ next: (c) => this.catalogs.set(c) });
        this.loadList();
    }

    // =====================================================
    //  LISTA Y FILTROS
    // =====================================================
    private _params(page: number) {
        return {
            search: this.search.trim(),
            company_id: this.filterCompany,
            role_id: this.filterRole,
            status: this.filterStatus || null,
            page,
            per_page: this.PER_PAGE,
        };
    }

    loadList(): void {
        this.loading.set(true);
        this.error.set(null);

        this._svc.list(this._params(this.page())).subscribe({
            next: (res) => {
                this.users.set(res.data);
                this.page.set(res.current_page);
                this.lastPage.set(res.last_page);
                this.total.set(res.total);
                this.loading.set(false);
            },
            error: (e) => {
                this.error.set(apiError(e));
                this.loading.set(false);
            },
        });
    }

    loadMore(): void {
        if (this.loading() || this.loadingMore() || this.page() >= this.lastPage()) return;

        this.loadingMore.set(true);
        this._svc.list(this._params(this.page() + 1)).subscribe({
            next: (res) => {
                this.users.update((u) => [...u, ...res.data]);
                this.page.set(res.current_page);
                this.lastPage.set(res.last_page);
                this.loadingMore.set(false);
            },
            error: (e) => {
                this.loadingMore.set(false);
                this.showToast(apiError(e));
            },
        });
    }

    applyFilters(): void {
        this.clearSelection();
        this.page.set(1);
        this.loadList();
    }

    onSearch(): void {
        if (this._searchTimer) clearTimeout(this._searchTimer);
        this._searchTimer = setTimeout(() => this.applyFilters(), 350);
    }

    clearFilters(): void {
        this.filterCompany = null;
        this.filterRole = null;
        this.filterStatus = '';
        this.applyFilters();
    }

    goTo(page: number): void {
        if (page < 1 || page > this.lastPage()) return;
        this.clearSelection();
        this.page.set(page);
        this.loadList();
    }

    get showCompanySelect(): boolean {
        return this.catalogs().companies.length > 1;
    }

    get activeFilters(): number {
        return (this.filterCompany ? 1 : 0) + (this.filterRole ? 1 : 0) + (this.filterStatus ? 1 : 0);
    }

    // =====================================================
    //  MODAL: DETALLE
    // =====================================================
    openDetail(user: AdminUser): void {
        this.drawerLoading.set(true);
        this.selected.set({ ...user, device_list: [] } as AdminUserDetail);

        this._svc.get(user.id).subscribe({
            next: (u) => {
                this.selected.set(u);
                this.drawerLoading.set(false);
            },
            error: (e) => {
                this.drawerLoading.set(false);
                this.showToast(apiError(e));
            },
        });
    }

    closeDetail(): void {
        this.selected.set(null);
    }

    // =====================================================
    //  MODAL: CREAR / EDITAR
    // =====================================================
    openCreate(): void {
        this.editingUser.set(null);
        this.formOpen.set(true);
    }

    openEdit(user: AdminUser): void {
        this.editingUser.set(user);
        this.formOpen.set(true);
    }

    closeForm(): void {
        this.formOpen.set(false);
        this.editingUser.set(null);
    }

    onFormSaved(e: UserSavedEvent): void {
        this.closeForm();

        if (e.mode === 'create') {
            this.tempPassword.set({ email: e.email, password: e.password });
        } else {
            this.showToast('Usuario actualizado.');
        }

        this.loadList();
    }

    // =====================================================
    //  CONFIRMACIÓN (modal único)
    // =====================================================
    onConfirmed(): void {
        this.confirm()?.run();
    }

    cancelConfirm(): void {
        if (this.confirmBusy()) return;
        this.confirm.set(null);
    }

    private _closeConfirm(): void {
        this.confirmBusy.set(false);
        this.confirm.set(null);
    }

    // =====================================================
    //  ESTADO (INDIVIDUAL)
    // =====================================================
    // Pide confirmación; el nombre se conserva para no tocar los templates.
    toggleStatus(user: AdminUser): void {
        const next = !user.is_active;

        this.confirm.set({
            title: next ? 'Activar usuario' : 'Desactivar usuario',
            message: next
                ? `¿Activar a ${user.full_name}?`
                : `¿Desactivar a ${user.full_name}? Se cerrarán todas sus sesiones.`,
            confirmText: next ? 'Activar' : 'Desactivar',
            variant: next ? 'success' : 'danger',
            run: () => this._doToggle(user, next),
        });
    }

    private _doToggle(user: AdminUser, next: boolean): void {
        this.confirmBusy.set(true);
        this.busyId.set(user.id);

        this._svc.updateStatus(user.id, next).subscribe({
            next: () => {
                this.busyId.set(null);
                this._closeConfirm();
                this.showToast(next ? 'Usuario activado.' : 'Usuario desactivado.');
                this.loadList();
                if (this.selected()?.id === user.id) this.selected.set(null);
            },
            error: (e) => {
                this.busyId.set(null);
                this._closeConfirm();
                this.showToast(apiError(e));
            },
        });
    }

    // =====================================================
    //  MÓVIL: sheet de acciones
    // =====================================================
    openActions(u: AdminUser): void {
        this.sheetUser.set(u);
        document.body.style.overflow = 'hidden';
    }

    closeActions(): void {
        this.sheetUser.set(null);
        document.body.style.overflow = '';
    }

    // =====================================================
    //  MÓVIL: long-press, swipe y selección múltiple
    // =====================================================
    onPressStart(u: AdminUser, e: PointerEvent): void {
        if (e.pointerType === 'mouse') return;
        this._longPressed = false;
        this._swipeUser = u;
        this._pressOrigin = { x: e.clientX, y: e.clientY };
        this._cancelTimer();
        this._pressTimer = setTimeout(() => {
            this._longPressed = true;
            this._haptic();
            this.toggleSelect(u);
        }, this.LONG_PRESS_MS);
    }

    onPressMove(e: PointerEvent): void {
        const dx = e.clientX - this._pressOrigin.x;
        const dy = e.clientY - this._pressOrigin.y;

        if (this.swipeId() !== null) {
            this.swipeX.set(Math.max(-120, Math.min(120, dx)));
            return;
        }
        if (!this._pressTimer) return;

        if (
            Math.abs(dx) > this.MOVE_TOLERANCE &&
            Math.abs(dx) > Math.abs(dy) * 1.5 &&
            !this.selectionMode()
        ) {
            this._cancelTimer();
            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
            this.swipeId.set(this._swipeUser!.id);
            this.swipeX.set(dx);
        } else if (Math.abs(dy) > this.MOVE_TOLERANCE) {
            this._cancelTimer();
        }
    }

    onPressEnd(): void {
        this._cancelTimer();
        const u = this._swipeUser;
        const x = this.swipeX();
        const swiping = this.swipeId() !== null;
        this.swipeId.set(null);
        this.swipeX.set(0);

        if (swiping && u) {
            this._longPressed = true;
            if (x >= this.SWIPE_TRIGGER) {
                this._haptic();
                this.openEdit(u);
            } else if (x <= -this.SWIPE_TRIGGER) {
                this._haptic();
                this.toggleStatus(u);
            }
        }
        setTimeout(() => (this._longPressed = false), 60);
    }

    onRowClick(u: AdminUser): void {
        if (this._longPressed) {
            this._longPressed = false;
            return;
        }
        if (this.selectionMode()) this.toggleSelect(u);
        else this.openDetail(u);
    }

    isSelected(u: AdminUser): boolean {
        return this.selectedIds().has(u.id);
    }

    toggleSelect(u: AdminUser): void {
        const wasEmpty = this.selectedIds().size === 0;

        this.selectedIds.update((s) => {
            const next = new Set(s);
            if (next.has(u.id)) next.delete(u.id);
            else next.add(u.id);
            return next;
        });

        if (wasEmpty && this.selectionMode()) this._pushSelectionState();
        if (!this.selectionMode()) this.clearSelection();
    }

    toggleSelectAll(): void {
        if (this.allSelected()) {
            this.clearSelection();
            return;
        }
        const wasEmpty = this.selectedIds().size === 0;
        this.selectedIds.set(new Set(this.users().map((u) => u.id)));
        if (wasEmpty) this._pushSelectionState();
    }

    clearSelection(fromPopState = false): void {
        if (this.selectedIds().size) this.selectedIds.set(new Set());
        if (!fromPopState && history.state?.usersSelection) history.back();
    }

    // ---------- Acciones masivas ----------
    askBulk(action: BulkAction): void {
        const next = action === 'activate';
        const targets = next ? this.toActivate() : this.toDeactivate();
        if (!targets.length) return;

        const n = targets.length;
        this.confirm.set({
            title: `${next ? 'Activar' : 'Desactivar'} ${n} usuario${n === 1 ? '' : 's'}`,
            message: next
                ? '¿Confirmas que quieres activar a los usuarios seleccionados?'
                : 'Se cerrarán todas sus sesiones.',
            confirmText: next ? 'Activar' : 'Desactivar',
            variant: next ? 'success' : 'danger',
            run: () => this._runBulk(targets, next),
        });
    }

    private _runBulk(targets: AdminUser[], next: boolean): void {
        this.confirmBusy.set(true);

        forkJoin(
            targets.map((u) =>
                this._svc.updateStatus(u.id, next).pipe(
                    map(() => true),
                    catchError(() => of(false)),
                ),
            ),
        ).subscribe((results) => {
            const ok = results.filter(Boolean).length;
            const failed = results.length - ok;

            this._closeConfirm();
            this.clearSelection();
            this._haptic();

            const verb = next ? 'activado' : 'desactivado';
            this.showToast(
                failed
                    ? `${ok} ${verb}${ok === 1 ? '' : 's'} · ${failed} con error`
                    : `${ok} usuario${ok === 1 ? '' : 's'} ${verb}${ok === 1 ? '' : 's'}`,
            );
            this.loadList();
        });
    }

    // =====================================================
    //  MÓVIL: pull-to-refresh
    // =====================================================
    onPullStart(e: TouchEvent): void {
        const scroller = this._scroller(e.currentTarget as HTMLElement);
        this._pullY = scroller.scrollTop <= 0 ? e.touches[0].clientY : null;
    }

    onPullMove(e: TouchEvent): void {
        if (this._pullY === null || this.swipeId() !== null) return;
        const dy = e.touches[0].clientY - this._pullY;
        this.pull.set(dy > 0 ? Math.min(dy * 0.5, 80) : 0);
    }

    onPullEnd(): void {
        if (this.pull() >= 60 && !this.loading()) {
            this._haptic();
            this.refreshing.set(true);
            this.page.set(1);
            this.loadList();
            setTimeout(() => this.refreshing.set(false), 600);
        }
        this.pull.set(0);
        this._pullY = null;
    }

    // =====================================================
    //  GLOBAL: Esc / botón atrás
    // =====================================================
    onEsc(): void {
        if (this.confirm()) this.cancelConfirm();
        else if (this.sheetUser()) this.closeActions();
        else if (this.selectionMode()) this.clearSelection();
        else if (this.filtersOpen()) this.filtersOpen.set(false);
    }

    onPopState(): void {
        if (this.selectionMode()) this.clearSelection(true);
    }

    // =====================================================
    //  HELPERS
    // =====================================================
    showToast(message: string): void {
        if (this._toastTimer) clearTimeout(this._toastTimer);
        this.toast.set(message);
        this._toastTimer = setTimeout(() => this.toast.set(null), 3500);
    }

    private _pushSelectionState(): void {
        history.pushState({ ...history.state, usersSelection: true }, '');
    }

    private _cancelTimer(): void {
        if (this._pressTimer) clearTimeout(this._pressTimer);
        this._pressTimer = null;
    }

    private _haptic(): void {
        navigator.vibrate?.(12);
    }

    private _scroller(el: HTMLElement): HTMLElement {
        let p: HTMLElement | null = el;
        while (p) {
            const oy = getComputedStyle(p).overflowY;
            if ((oy === 'auto' || oy === 'scroll') && p.scrollHeight > p.clientHeight) return p;
            p = p.parentElement;
        }
        return (document.scrollingElement as HTMLElement) ?? document.documentElement;
    }
}