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
import { catchError, forkJoin, map, Observable, of } from 'rxjs';
import { Devicesservice } from 'app/core/auth/services/cruds/devices/devices.service';
import { apiError } from 'app/shared/Utils/http-error';
import {
    BulkAction,
    Device,
    DeviceDetailActionEvent,
    DeviceStatus,
    DeviceSummary,
    Tab,
} from 'app/shared/types/Admin/Devices/Devices.types';
import {
    ConfirmVariant,
    UserConfirmModalComponent,
} from 'app/shared/components/common/confirm/userconfirmmodal';
import { DeviceDetailsModalComponent } from 'app/shared/components/modals/devicemanagement/details/devicedetailsmodal';
import { DeviceReasonCompletedEvent, DeviceRevokeModalComponent, ReasonAction } from 'app/shared/components/modals/devicemanagement/revoke/devicerevokemodal';
import { ConfirmState } from 'app/shared/types/common/common.types';

@Component({
    selector: 'users-devices',
    standalone: true,
    imports: [
        DatePipe,
        FormsModule,
        MatIconModule,
        UserConfirmModalComponent,
        DeviceDetailsModalComponent,
        DeviceRevokeModalComponent,
    ],
    templateUrl: './devices.html',
    styleUrl: './devices.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: {
        '(document:keydown.escape)': 'onEsc()',
        '(window:popstate)': 'onPopState()',
    },
})
export class DevicesComponent implements OnInit {
    private _svc = inject(Devicesservice);
    private _searchTimer: ReturnType<typeof setTimeout> | null = null;
    private _defaultTabApplied = false;

    // ---------- Constantes ----------
    private readonly PER_PAGE = 15;
    private readonly SWIPE_TRIGGER = 80;
    private readonly LONG_PRESS_MS = 450;
    private readonly MOVE_TOLERANCE = 10;

    readonly tabs: { key: Tab; label: string; icon: string }[] = [
        { key: 'all', label: 'Todos', icon: 'heroicons_outline:device-phone-mobile' },
        { key: 'pending', label: 'Pendientes', icon: 'heroicons_outline:clock' },
        { key: 'approved', label: 'Aprobados', icon: 'heroicons_outline:check-circle' },
        { key: 'rejected', label: 'Rechazados', icon: 'heroicons_outline:x-circle' },
        { key: 'revoked', label: 'Revocados', icon: 'heroicons_outline:no-symbol' },
    ];

    activeTab = signal<Tab>('pending');
    search = '';
    page = signal(1);
    lastPage = signal(1);
    total = signal(0);

    devices = signal<Device[]>([]);
    summary = signal<DeviceSummary>({ pending: 0, approved: 0, rejected: 0, revoked: 0 });
    loading = signal(false);
    loadingMore = signal(false);
    error = signal<string | null>(null);
    toast = signal<string | null>(null);
    busyId = signal<number | null>(null);
    bulkBusy = signal(false);

    // Modales delegados
    detailDevice = signal<Device | null>(null);
    reasonModal = signal<{ devices: Device[]; action: ReasonAction } | null>(null);

    // Confirmación (aprobar por swipe / lista / en lote)
    confirm = signal<ConfirmState | null>(null);
    confirmBusy = signal(false);

    // ---------- Móvil: sheet de acciones ----------
    sheetDevice = signal<Device | null>(null);

    // ---------- Móvil: selección múltiple ----------
    selectedIds = signal<Set<number>>(new Set());
    selectionMode = computed(() => this.selectedIds().size > 0);
    selectedDevices = computed(() => this.devices().filter((d) => this.selectedIds().has(d.id)));
    toApprove = computed(() => this.selectedDevices().filter((d) => d.status !== 'approved'));
    toReject = computed(() => this.selectedDevices().filter((d) => d.status === 'pending'));
    toRevoke = computed(() => this.selectedDevices().filter((d) => d.status === 'approved'));
    allSelected = computed(
        () => this.devices().length > 0 && this.selectedIds().size === this.devices().length,
    );

    // ---------- Móvil: swipe / pull-to-refresh ----------
    swipeId = signal<number | null>(null);
    swipeX = signal(0);
    pull = signal(0);
    refreshing = signal(false);

    // ---------- Privados (móvil) ----------
    private _sentinel = viewChild<ElementRef<HTMLElement>>('sentinel');
    private _toastTimer: ReturnType<typeof setTimeout> | null = null;
    private _pullY: number | null = null;
    private _swipeDevice: Device | null = null;
    private _pressTimer: ReturnType<typeof setTimeout> | null = null;
    private _pressOrigin = { x: 0, y: 0 };
    private _longPressed = false;

    constructor() {
        // Scroll infinito (solo dispara en móvil: en PC el sentinel está oculto)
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
        this._defaultTabApplied = false;
        this.loadSummary(true);
    }

    // =====================================================
    //  LISTA Y FILTROS
    // =====================================================
    private _isMobileList(): boolean {
        return typeof window !== 'undefined' && window.matchMedia('(max-width: 1023px)').matches;
    }

    private _params(page: number) {
        const tab = this.activeTab();
        return {
            status: tab === 'all' ? null : tab,
            search: this.search.trim(),
            page,
            per_page: this.PER_PAGE,
        };
    }

    reload(): void {
        if (this._isMobileList()) this.page.set(1);
        this.loadList();
        this.loadSummary();
    }

    loadList(): void {
        this.loading.set(true);
        this.error.set(null);

        this._svc.list(this._params(this.page())).subscribe({
            next: (res) => {
                this.devices.set(res.data);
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
                this.devices.update((d) => [...d, ...res.data]);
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

    loadSummary(initialLoad = false): void {
        this._svc.summary().subscribe({
            next: (s) => {
                this.summary.set(s);

                if (initialLoad && !this._defaultTabApplied) {
                    this._defaultTabApplied = true;
                    this.activeTab.set(s.pending > 0 ? 'pending' : 'all');
                    this.page.set(1);
                    this.loadList();
                    return;
                }

                const current = this.activeTab();
                if (current !== 'all' && s[current] === 0) {
                    this.setTab('all');
                }
            },
            error: (e) => {
                if (initialLoad && !this._defaultTabApplied) {
                    this._defaultTabApplied = true;
                    this.activeTab.set('all');
                    this.loadList();
                } else {
                    this.showToast(apiError(e));
                }
            },
        });
    }

    setTab(tab: Tab): void {
        this.clearSelection();
        this.activeTab.set(tab);
        this.page.set(1);
        this.loadList();
    }

    onSearch(): void {
        if (this._searchTimer) clearTimeout(this._searchTimer);
        this._searchTimer = setTimeout(() => {
            this.clearSelection();
            this.page.set(1);
            this.loadList();
        }, 350);
    }

    goTo(page: number): void {
        if (page < 1 || page > this.lastPage()) return;
        this.clearSelection();
        this.page.set(page);
        this.loadList();
    }

    count(tab: Tab): number | null {
        if (tab === 'all') return null;
        return this.summary()[tab];
    }

    // =====================================================
    //  MODALES (Detalle / Rechazo / Revocación)
    // =====================================================
    openDetail(device: Device): void {
        this.detailDevice.set(device);
    }

    closeDetail(): void {
        this.detailDevice.set(null);
    }

    onDetailApproved(ev: DeviceDetailActionEvent): void {
        this.detailDevice.set(null);
        if (ev.message) this.showToast(ev.message);
        this.reload();
    }

    askReason(device: Device, action: ReasonAction): void {
        this.reasonModal.set({ devices: [device], action });
    }

    onReasonCompleted(ev: DeviceReasonCompletedEvent): void {
        this.reasonModal.set(null);
        this._haptic();
        this.showToast(ev.message);

        if (ev.deviceIds.length > 1) {
            this.clearSelection();
        }

        const openId = this.detailDevice()?.id;
        if (openId && ev.deviceIds.includes(openId)) {
            this.detailDevice.set(null);
        }

        this.reload();
    }

    // =====================================================
    //  APROBACIÓN DIRECTA / CONFIRMACIÓN
    // =====================================================
    approve(device: Device): void {
        this.busyId.set(device.id);
        this._svc.approve(device.id).subscribe({
            next: () => {
                this.busyId.set(null);
                this.showToast('Dispositivo aprobado.');
                this.reload();
            },
            error: (e) => {
                this.busyId.set(null);
                this.showToast(apiError(e));
            },
        });
    }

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

    askApprove(device: Device): void {
        const re = device.status !== 'pending';
        this.confirm.set({
            title: re ? 'Re-aprobar dispositivo' : 'Aprobar dispositivo',
            message: `¿Aprobar ${this.deviceTitle(device)} de ${device.owner.name}?`,
            confirmText: 'Aprobar',
            variant: 'success',
            run: () => this._doApprove(device),
        });
    }

    private _doApprove(device: Device): void {
        this.confirmBusy.set(true);
        this.busyId.set(device.id);

        this._svc.approve(device.id).subscribe({
            next: () => {
                this.busyId.set(null);
                this._closeConfirm();
                this.showToast('Dispositivo aprobado.');
                this.reload();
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
    openActions(d: Device): void {
        this.sheetDevice.set(d);
        document.body.style.overflow = 'hidden';
    }

    closeActions(): void {
        this.sheetDevice.set(null);
        document.body.style.overflow = '';
    }

    // =====================================================
    //  MÓVIL: long-press, swipe y selección múltiple
    // =====================================================
    swipeCfg(d: Device): { right: boolean; left: boolean } {
        return {
            right: d.status !== 'approved',
            left: d.status === 'pending' || d.status === 'approved',
        };
    }

    rightLabel(d: Device): string {
        return d.status === 'pending' ? 'Aprobar' : 'Re-aprobar';
    }

    leftLabel(d: Device): string {
        return d.status === 'pending' ? 'Rechazar' : 'Revocar';
    }

    onPressStart(d: Device, e: PointerEvent): void {
        if (e.pointerType === 'mouse') return;
        this._longPressed = false;
        this._swipeDevice = d;
        this._pressOrigin = { x: e.clientX, y: e.clientY };
        this._cancelTimer();
        this._pressTimer = setTimeout(() => {
            this._longPressed = true;
            this._haptic();
            this.toggleSelect(d);
        }, this.LONG_PRESS_MS);
    }

    onPressMove(e: PointerEvent): void {
        const d = this._swipeDevice;
        if (!d) return;

        const cfg = this.swipeCfg(d);
        const dx = e.clientX - this._pressOrigin.x;
        const dy = e.clientY - this._pressOrigin.y;

        if (this.swipeId() !== null) {
            const min = cfg.left ? -120 : 0;
            const max = cfg.right ? 120 : 0;
            this.swipeX.set(Math.max(min, Math.min(max, dx)));
            return;
        }
        if (!this._pressTimer) return;

        const allowed = (dx > 0 && cfg.right) || (dx < 0 && cfg.left);

        if (
            allowed &&
            Math.abs(dx) > this.MOVE_TOLERANCE &&
            Math.abs(dx) > Math.abs(dy) * 1.5 &&
            !this.selectionMode()
        ) {
            this._cancelTimer();
            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
            this.swipeId.set(d.id);
            this.swipeX.set(dx);
        } else if (Math.abs(dy) > this.MOVE_TOLERANCE || Math.abs(dx) > this.MOVE_TOLERANCE) {
            this._cancelTimer();
        }
    }

    onPressEnd(): void {
        this._cancelTimer();
        const d = this._swipeDevice;
        const x = this.swipeX();
        const swiping = this.swipeId() !== null;
        this.swipeId.set(null);
        this.swipeX.set(0);

        if (swiping && d) {
            this._longPressed = true;
            if (x >= this.SWIPE_TRIGGER) {
                this._haptic();
                this.askApprove(d);
            } else if (x <= -this.SWIPE_TRIGGER) {
                this._haptic();
                this.askReason(d, d.status === 'pending' ? 'reject' : 'revoke');
            }
        }
        setTimeout(() => (this._longPressed = false), 60);
    }

    onRowClick(d: Device): void {
        if (this._longPressed) {
            this._longPressed = false;
            return;
        }
        if (this.selectionMode()) this.toggleSelect(d);
        else this.openDetail(d);
    }

    isSelected(d: Device): boolean {
        return this.selectedIds().has(d.id);
    }

    toggleSelect(d: Device): void {
        const wasEmpty = this.selectedIds().size === 0;

        this.selectedIds.update((s) => {
            const next = new Set(s);
            if (next.has(d.id)) next.delete(d.id);
            else next.add(d.id);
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
        this.selectedIds.set(new Set(this.devices().map((d) => d.id)));
        if (wasEmpty) this._pushSelectionState();
    }

    clearSelection(fromPopState = false): void {
        if (this.selectedIds().size) this.selectedIds.set(new Set());
        if (!fromPopState && history.state?.devicesSelection) history.back();
    }

    // ---------- Acciones masivas ----------
    askBulk(action: BulkAction): void {
        const targets =
            action === 'approve'
                ? this.toApprove()
                : action === 'reject'
                  ? this.toReject()
                  : this.toRevoke();
        if (!targets.length) return;

        if (action !== 'approve') {
            this.reasonModal.set({ devices: targets, action });
            return;
        }

        const n = targets.length;
        this.confirm.set({
            title: `Aprobar ${n} dispositivo${n === 1 ? '' : 's'}`,
            message: '¿Confirmas que quieres aprobar los dispositivos seleccionados?',
            confirmText: 'Aprobar',
            variant: 'success',
            run: () => this._runBulk(targets, (d) => this._svc.approve(d.id), 'aprobado'),
        });
    }

    private _runBulk(
        targets: Device[],
        call: (d: Device) => Observable<unknown>,
        done: string,
    ): void {
        this.bulkBusy.set(true);
        this.confirmBusy.set(true);

        forkJoin(
            targets.map((d) =>
                call(d).pipe(
                    map(() => true),
                    catchError(() => of(false)),
                ),
            ),
        ).subscribe((results) => {
            const ok = results.filter(Boolean).length;
            const failed = results.length - ok;
            const s = ok === 1 ? '' : 's';

            this.bulkBusy.set(false);
            this._closeConfirm();
            this.clearSelection();
            this._haptic();

            this.showToast(
                failed
                    ? `${ok} ${done}${s} · ${failed} con error`
                    : `${ok} dispositivo${s} ${done}${s}`,
            );
            this.reload();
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
            this.reload();
            setTimeout(() => this.refreshing.set(false), 600);
        }
        this.pull.set(0);
        this._pullY = null;
    }

    // =====================================================
    //  GLOBAL: Esc / botón atrás
    // =====================================================
    onEsc(): void {
        // Los modales hijos (DeviceRevokeModalComponent y DeviceDetailsModalComponent)
        // manejan su propio Escape respetando su estado `busy()`.
        if (this.reasonModal() || this.detailDevice()) return;

        if (this.confirm()) this.cancelConfirm();
        else if (this.sheetDevice()) this.closeActions();
        else if (this.selectionMode()) this.clearSelection();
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
        history.pushState({ ...history.state, devicesSelection: true }, '');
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

    // ---------- Helpers de vista ----------
    statusLabel(s: DeviceStatus): string {
        return {
            pending: 'Pendiente',
            approved: 'Aprobado',
            rejected: 'Rechazado',
            revoked: 'Revocado',
        }[s];
    }

    statusClass(s: DeviceStatus): string {
        return {
            pending: 'bg-amber-100 text-amber-800',
            approved: 'bg-green-100 text-green-800',
            rejected: 'bg-red-100 text-red-800',
            revoked: 'bg-gray-200 text-gray-700',
        }[s];
    }

    statusDot(s: DeviceStatus): string {
        return {
            pending: 'bg-amber-500',
            approved: 'bg-success-500',
            rejected: 'bg-danger-500',
            revoked: 'bg-gray-400 dark:bg-gray-500',
        }[s];
    }

    deviceTitle(d: Device): string {
        return d.name || [d.brand, d.model].filter(Boolean).join(' ') || `Dispositivo #${d.id}`;
    }

    visibleTabs = computed(() => {
        const s = this.summary();
        return this.tabs.filter((t) => t.key === 'all' || s[t.key] > 0);
    });
}