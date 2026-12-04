import { DatePipe } from '@angular/common';
import {
    ChangeDetectionStrategy,
    Component,
    computed,
    DestroyRef,
    inject,
    OnInit,
    signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { apiError } from 'app/shared/Utils/http-error';
import { StatusFilter } from 'app/shared/types/common/common.types';
import {
    QrPoint,
    QrPointFilters,
    QRPointService,
    QrPointWingOption,
    QrTokenResponse,
} from 'app/core/auth/services/qrpoint/qrpoint.service';
import { FormsQRPointComponent, QrPointFormSaved } from 'app/shared/components/modals/qrpointmanagement/forms/formsqrpointmodal';
import { QrPointActionDone, QRQRPointComponent, ReasonAction } from 'app/shared/components/modals/qrpointmanagement/qr/qrpointmodal';
import { DetailsQRPointComponent } from 'app/shared/components/modals/qrpointmanagement/details/detailsqrpointmodal';
import { QRTokenComponent } from 'app/shared/components/modals/qrpointmanagement/token/qrtokenqrpoint';


@Component({
    selector: 'qr-point-company',
    standalone: true,
    imports: [
        FormsModule,
        MatIconModule,
        FormsQRPointComponent,
        QRQRPointComponent,
        DetailsQRPointComponent,
        QRTokenComponent,
    ],
    templateUrl: './qrpoint.html',
    styleUrl: './qrpoint.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: 'flex flex-auto flex-col min-h-0' },
})
export class QRPointComponent implements OnInit {
    private readonly _service = inject(QRPointService);
    private readonly _destroyRef = inject(DestroyRef);
    private _searchTimer: ReturnType<typeof setTimeout> | null = null;

    readonly perPageOptions = [10, 15, 25, 50];

    // --------------------------------------------------
    // UI (drawer de filtros / sheet de acciones móvil)
    // --------------------------------------------------

    readonly filtersOpen = signal(false);
    readonly sheetPoint = signal<QrPoint | null>(null);

    // --------------------------------------------------
    // CATÁLOGOS
    // --------------------------------------------------

    readonly wings = signal<QrPointWingOption[]>([]);

    /** Empresas distintas dentro del alcance. Más de una solo ocurre con superadmin. */
    readonly companies = computed(() => {
        const map = new Map<number, string>();
        for (const w of this.wings()) {
            map.set(w.company_id, w.company_name ?? `Empresa ${w.company_id}`);
        }
        return [...map].map(([id, name]) => ({ id, name }));
    });
    readonly showCompanyFilter = computed(() => this.companies().length > 1);

    /** Alas filtradas por la empresa elegida (si aplica). */
    readonly wingsForFilter = computed(() => {
        const companyId = this.companyFilter();
        return companyId ? this.wings().filter((w) => w.company_id === companyId) : this.wings();
    });

    // --------------------------------------------------
    // LISTADO
    // --------------------------------------------------

    readonly points = signal<QrPoint[]>([]);
    readonly loading = signal(false);
    readonly loadError = signal<string | null>(null);
    readonly search = signal('');
    readonly statusFilter = signal<StatusFilter>('all');
    readonly wingFilter = signal<number | null>(null);
    readonly companyFilter = signal<number | null>(null);
    readonly page = signal(1);
    readonly perPage = signal(15);
    readonly lastPage = signal(1);
    readonly total = signal(0);

    readonly hasPrev = computed(() => this.page() > 1);
    readonly hasNext = computed(() => this.page() < this.lastPage());
    readonly isEmpty = computed(() => !this.loading() && !this.loadError() && this.points().length === 0);

    readonly activeFiltersCount = computed(
        () =>
            (this.statusFilter() !== 'all' ? 1 : 0) +
            (this.wingFilter() !== null ? 1 : 0) +
            (this.companyFilter() !== null ? 1 : 0),
    );
    readonly hasActiveFilters = computed(
        () =>
            !!this.search().trim() ||
            this.statusFilter() !== 'all' ||
            this.wingFilter() !== null ||
            this.companyFilter() !== null,
    );

    // --------------------------------------------------
    // FORMULARIO (crear / editar) — la lógica vive en FormsQRPointComponent
    // --------------------------------------------------

    readonly formOpen = signal(false);
    readonly editing = signal<QrPoint | null>(null);

    /** Ala que se preselecciona al crear. */
    readonly defaultWingId = computed(
        () => this.wingFilter() ?? (this.wings().length === 1 ? this.wings()[0].id : null),
    );

    // --------------------------------------------------
    // DETALLE — la lógica vive en DetailsQRPointComponent
    // --------------------------------------------------

    readonly detailPoint = signal<QrPoint | null>(null);

    // --------------------------------------------------
    // ESTATUS / REGENERAR / ELIMINAR — la lógica vive en QRQRPointComponent
    // --------------------------------------------------

    readonly pendingAction = signal<ReasonAction | null>(null);
    readonly busyIds = signal<ReadonlySet<number>>(new Set());

    // --------------------------------------------------
    // TOKEN EMITIDO (se ve una sola vez) — la lógica vive en QRTokenComponent
    // --------------------------------------------------

    /** Respuesta con el token en claro: solo vive en memoria mientras el modal está abierto. */
    readonly issued = signal<QrTokenResponse | null>(null);

    // --------------------------------------------------
    // AVISOS
    // --------------------------------------------------

    readonly notice = signal<{ type: 'success' | 'error'; text: string } | null>(null);

    // --------------------------------------------------
    // LIFECYCLE
    // --------------------------------------------------

    ngOnInit(): void {
        this.loadCatalogs();
        this.load();
    }

    // --------------------------------------------------
    // CARGA
    // --------------------------------------------------

    loadCatalogs(): void {
        this._service
            .catalogs()
            .pipe(takeUntilDestroyed(this._destroyRef))
            .subscribe({
                next: (c) => this.wings.set(c.wings),
                error: (err) =>
                    this.showNotice('error', this.errorMessage(err, 'No se pudo cargar el catálogo de alas.')),
            });
    }

    load(): void {
        this.loading.set(true);
        this.loadError.set(null);

        this._service
            .list(this.buildFilters())
            .pipe(takeUntilDestroyed(this._destroyRef))
            .subscribe({
                next: (res) => {
                    this.points.set(res.data);
                    this.page.set(res.current_page);
                    this.lastPage.set(res.last_page);
                    this.total.set(res.total);
                    this.loading.set(false);
                },
                error: (err) => {
                    this.loadError.set(this.errorMessage(err, 'No se pudieron cargar los puntos QR.'));
                    this.loading.set(false);
                },
            });
    }

    // --------------------------------------------------
    // FILTROS Y PAGINACIÓN
    // --------------------------------------------------

    onSearchChange(value: string): void {
        this.search.set(value);

        if (this._searchTimer) {
            clearTimeout(this._searchTimer);
        }

        this._searchTimer = setTimeout(() => this.applyFilters(), 350);
    }

    onStatusFilterChange(value: StatusFilter): void {
        this.statusFilter.set(value);
        this.applyFilters();
    }

    onCompanyFilterChange(value: number | null): void {
        this.companyFilter.set(value ? Number(value) : null);

        // Si el ala elegida ya no pertenece a la empresa, se limpia.
        const wingId = this.wingFilter();
        if (wingId && !this.wingsForFilter().some((w) => w.id === wingId)) {
            this.wingFilter.set(null);
        }

        this.applyFilters();
    }

    onWingFilterChange(value: number | null): void {
        this.wingFilter.set(value ? Number(value) : null);
        this.applyFilters();
    }

    onPerPageChange(value: number): void {
        this.perPage.set(Number(value));
        this.applyFilters();
    }

    clearFilters(): void {
        this.search.set('');
        this.statusFilter.set('all');
        this.wingFilter.set(null);
        this.companyFilter.set(null);
        this.applyFilters();
    }

    clearDrawerFilters(): void {
        this.statusFilter.set('all');
        this.wingFilter.set(null);
        this.companyFilter.set(null);
        this.applyFilters();
    }

    goToPage(page: number): void {
        if (page < 1 || page > this.lastPage() || page === this.page()) {
            return;
        }

        this.page.set(page);
        this.load();
    }

    prevPage(): void {
        this.goToPage(this.page() - 1);
    }

    nextPage(): void {
        this.goToPage(this.page() + 1);
    }

    private applyFilters(): void {
        this.page.set(1);
        this.load();
    }

    // --------------------------------------------------
    // CREAR / EDITAR
    // --------------------------------------------------

    openCreate(): void {
        this.editing.set(null);
        this.formOpen.set(true);
    }

    openEdit(point: QrPoint): void {
        this.editing.set(point);
        this.formOpen.set(true);
    }

    closeForm(): void {
        this.formOpen.set(false);
        this.editing.set(null);
    }

    onFormSaved(event: QrPointFormSaved): void {
        this.closeForm();

        if (event.mode === 'create') {
            // El alta devuelve el token en claro: hay que mostrarlo ya.
            this.issueToken(event.res);
        } else {
            this.showNotice('success', event.res.message);
        }

        this.load();
    }

    // --------------------------------------------------
    // DETALLE
    // --------------------------------------------------

    openDetail(point: QrPoint): void {
        this.detailPoint.set(point);
    }

    closeDetail(): void {
        this.detailPoint.set(null);
    }

    // --------------------------------------------------
    // ESTATUS / REGENERAR / ELIMINAR
    // --------------------------------------------------

    askToggleStatus(point: QrPoint): void {
        this.pendingAction.set({ type: 'status', point, isActive: !point.is_active });
    }

    askRegenerate(point: QrPoint): void {
        this.pendingAction.set({ type: 'regenerate', point });
    }

    askDelete(point: QrPoint): void {
        this.pendingAction.set({ type: 'delete', point });
    }

    closeActionDialog(): void {
        this.pendingAction.set(null);
    }

    onActionDone(event: QrPointActionDone): void {
        this.closeActionDialog();

        switch (event.type) {
            case 'status':
                this.replacePoint(event.res.data);
                this.showNotice('success', event.res.message);
                break;

            case 'regenerate':
                this.replacePoint(event.res.data);
                this.issueToken(event.res);
                break;

            case 'delete':
                this.showNotice('success', event.res.message);

                if (this.points().length === 1 && this.page() > 1) {
                    this.page.update((p) => p - 1);
                }
                this.load();
                break;
        }
    }

    setBusy(id: number, busy: boolean): void {
        this.busyIds.update((set) => {
            const next = new Set(set);
            busy ? next.add(id) : next.delete(id);
            return next;
        });
    }

    isBusy(id: number): boolean {
        return this.busyIds().has(id);
    }

    // --------------------------------------------------
    // TOKEN EMITIDO
    // --------------------------------------------------

    private issueToken(res: QrTokenResponse): void {
        this.issued.set(res);
    }

    /** Descarta el token de memoria. Ya no se puede volver a consultar. */
    closeIssued(): void {
        this.issued.set(null);
    }

    // --------------------------------------------------
    // UI: DRAWER / SHEET
    // --------------------------------------------------

    openActions(point: QrPoint): void {
        this.sheetPoint.set(point);
    }

    closeActions(): void {
        this.sheetPoint.set(null);
    }

    openFilters(): void {
        this.filtersOpen.set(true);
    }

    closeFilters(): void {
        this.filtersOpen.set(false);
    }

    // --------------------------------------------------
    // HELPERS
    // --------------------------------------------------

    hasLocation(point: QrPoint): boolean {
        return point.latitude !== null && point.longitude !== null;
    }

    mapsUrl(point: QrPoint): string | null {
        return this.hasLocation(point)
            ? `https://www.google.com/maps?q=${point.latitude},${point.longitude}`
            : null;
    }

    wingCompanyName(wingId: number): string | null {
        return this.wings().find((w) => w.id === wingId)?.company_name ?? null;
    }

    showNotice(type: 'success' | 'error', text: string): void {
        this.notice.set({ type, text });
        setTimeout(() => {
            if (this.notice()?.text === text) {
                this.notice.set(null);
            }
        }, 4000);
    }

    dismissNotice(): void {
        this.notice.set(null);
    }

    trackById = (_: number, point: QrPoint): number => point.id;

    private buildFilters(): QrPointFilters {
        const status = this.statusFilter();

        return {
            search: this.search().trim() || undefined,
            is_active: status === 'all' ? undefined : status === 'active',
            wing_id: this.wingFilter() ?? undefined,
            company_id: this.companyFilter() ?? undefined,
            page: this.page(),
            per_page: this.perPage(),
        };
    }

    private replacePoint(updated: QrPoint): void {
        this.points.update((list) => list.map((p) => (p.id === updated.id ? updated : p)));
    }

    private errorMessage(err: unknown, fallback: string): string {
        return apiError(err) || fallback;
    }
}