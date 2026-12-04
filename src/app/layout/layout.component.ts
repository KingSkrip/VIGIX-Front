import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    OnInit,
    ViewEncapsulation,
    computed,
    inject,
    signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { combineLatest, filter, finalize, map } from 'rxjs';
import { AuthService } from 'app/core/auth/services/auth/auth.service';
import { PasskeyService } from 'app/core/auth/services/auth/passkey.service';
import { UserService } from 'app/core/auth/services/users/user.service';
import { APP_ASSETS } from 'app/core/config/app-assets.config';
import { APP_CONFIG } from 'app/core/config/app-config';
import { NotificationsSheet } from 'app/shared/components/modals/layout/notifications/movil/notifications-sheet';
import { PerfilSheet } from 'app/shared/components/modals/layout/perfil/movil/perfil-sheet';
import { MenuSheet } from 'app/shared/components/modals/menu/movil/menu-sheet';
import { LayoutMenuLink, LayoutNotification, LayoutUser } from 'app/shared/types/Layout/Layout.type';
import { NavigationItem, NavigationService } from 'src/components/navigation';
import { ConfigService } from '../core/auth/services/config/config.service';
import { MediaWatcherService } from '../core/auth/services/media-watcher';
import { Sidebar } from './common/sidebar/sidebar';

const MOBILE_QUERY = '(max-width: 1023.98px)';
@Component({
    selector: 'layout',
    templateUrl: './layout.component.html',
    styleUrl: './layout.component.scss',
    encapsulation: ViewEncapsulation.None,
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [RouterOutlet, RouterLink, NgTemplateOutlet, MatIconModule, Sidebar, MenuSheet, NotificationsSheet, PerfilSheet],
    host: { '(document:keydown.escape)': 'onEscape()' },
})
export class LayoutComponent implements OnInit {
    private readonly _document = inject(DOCUMENT);
    private readonly _destroyRef = inject(DestroyRef);
    private readonly _router = inject(Router);
    private readonly _configService = inject(ConfigService);
    private readonly _mediaWatcher = inject(MediaWatcherService);
    private readonly _authService = inject(AuthService);
    private readonly _userService = inject(UserService);
    private readonly _navigationService = inject(NavigationService);
    private readonly _passkeys = inject(PasskeyService);
    readonly appName = APP_CONFIG.appName;
    readonly assets = APP_ASSETS;
    readonly currentYear = new Date().getFullYear();
    readonly menuLinks: LayoutMenuLink[] = [
        { label: 'Configuración', route: '/settings', icon: 'heroicons_outline:cog-6-tooth' },
        { label: 'Ayuda y soporte', route: '/help', icon: 'heroicons_outline:question-mark-circle' },
    ];

    readonly sidebarOpen = signal(false);
    readonly userMenuOpen = signal(false);
    readonly notificationsOpen = signal(false);
    readonly isSigningOut = signal(false);
    readonly currentUrl = signal(this._router.url);
    readonly navigationItems = signal<NavigationItem[]>([]);
    readonly roleId = signal<number | null>(null);
    readonly user = signal<LayoutUser>({ name: 'Usuario', email: '', avatar: '' });
    readonly passkeySupported = signal(false);
    readonly passkeyEnabled = signal(false);
    readonly passkeyBusy = signal(false);
    readonly passkeyMessage = signal<{ type: 'ok' | 'error'; text: string } | null>(null);
    readonly notifications = signal<LayoutNotification[]>([
        {
            id: '1',
            title: 'Nueva alerta',
            description: 'Se detectó movimiento en la cámara 3.',
            time: 'Hace 5 min',
            read: false,
        },
        {
            id: '2',
            title: 'Reporte generado',
            description: 'El reporte semanal está listo.',
            time: 'Hace 1 h',
            read: false,
        },
        {
            id: '3',
            title: 'Bienvenido a VIGIX',
            description: 'Tu cuenta fue configurada correctamente.',
            time: 'Ayer',
            read: true,
        },
    ]);
    readonly unreadCount = computed(() => this.notifications().filter((n) => !n.read).length);
    readonly anyPanelOpen = computed(
        () => this.sidebarOpen() || this.userMenuOpen() || this.notificationsOpen(),
    );
    readonly homeRoute = computed(() => {
        const items = this._navigationService.getFlatNavigation(this.navigationItems());
        return items.find((i) => i.id === 'dashboards.inicio')?.link ?? items[0]?.link ?? '/';
    });
    readonly isHome = computed(() => {
        const path = this.currentUrl().split(/[?#]/)[0];
        const home = this.homeRoute();
        return path === home || path.startsWith(home + '/');
    });

    readonly initials = computed(() => {
        const name = this.user().name.trim();
        if (!name) {
            return 'U';
        }
        return name
            .split(/\s+/)
            .slice(0, 2)
            .map((part) => part.charAt(0).toUpperCase())
            .join('');
    });

    ngOnInit(): void {
        this._watchScheme();
        this._loadAuthenticatedUser();
        this._loadPasskeyState();
        this._closePanelsOnNavigation();
    }

    toggleSidebar(): void {
        this.closeMenus();
        this.sidebarOpen.update((open) => !open);
    }
    toggleUserMenu(): void {
        this.notificationsOpen.set(false);
        this._closeSidebarIfMobile();
        this.userMenuOpen.update((open) => !open);
    }

    toggleNotifications(): void {
        this.userMenuOpen.set(false);
        this._closeSidebarIfMobile();
        this.notificationsOpen.update((open) => !open);
    }

    closeSidebar(): void {
        this.sidebarOpen.set(false);
    }

    closeMenus(): void {
        this.userMenuOpen.set(false);
        this.notificationsOpen.set(false);
    }

    closeAll(): void {
        this.closeMenus();
        this._closeSidebarIfMobile();
    }

    onEscape(): void {
        this.closeAll();
    }

    markAsRead(id: string): void {
        this.notifications.update((list) =>
            list.map((n) => (n.id === id ? { ...n, read: true } : n)),
        );
    }

    markAllAsRead(): void {
        this.notifications.update((list) => list.map((n) => ({ ...n, read: true })));
    }

    signOut(): void {
        if (this.isSigningOut()) {
            return;
        }

        this.isSigningOut.set(true);
        this.closeMenus();

        this._authService
            .signOut()
            .pipe(
                takeUntilDestroyed(this._destroyRef),
                finalize(() => this.isSigningOut.set(false)),
            )
            .subscribe({
                next: () => this._router.navigateByUrl('/sign-in'),
                error: (error) => console.error('Error al cerrar sesión:', error),
            });
    }

    async togglePasskey(): Promise<void> {
        if (this.passkeyBusy()) {
            return;
        }

        this.passkeyBusy.set(true);
        this.passkeyMessage.set(null);

        try {
            if (this.passkeyEnabled()) {
                await this._passkeys.disable();
                this.passkeyEnabled.set(false);
                this.passkeyMessage.set({ type: 'ok', text: 'Huella desactivada en este dispositivo.' });
            } else {
                await this._passkeys.register('Mi dispositivo');
                this.passkeyEnabled.set(true);
                this.passkeyMessage.set({ type: 'ok', text: 'Huella activada. Ya puedes entrar con ella.' });
            }
        } catch (e: any) {
            if (e?.name === 'NotAllowedError') {
                return;
            }

            if (e?.name === 'InvalidStateError') {
                this.passkeyEnabled.set(true);
                this.passkeyMessage.set({ type: 'ok', text: 'La huella ya estaba activada aquí.' });
                return;
            }

            this.passkeyMessage.set({
                type: 'error',
                text: e?.error?.message ?? 'No se pudo completar la operación.',
            });
        } finally {
            this.passkeyBusy.set(false);
        }
    }

    private _isMobile(): boolean {
        return this._document.defaultView?.matchMedia(MOBILE_QUERY).matches ?? false;
    }
    private _closeSidebarIfMobile(): void {
        if (this._isMobile()) {
            this.closeSidebar();
        }
    }

    private _closePanelsOnNavigation(): void {
        this._router.events
            .pipe(
                filter((e): e is NavigationEnd => e instanceof NavigationEnd),
                takeUntilDestroyed(this._destroyRef),
            )
            .subscribe((e) => {
                this.currentUrl.set(e.urlAfterRedirects);
                this.closeAll();
            });
    }

    private _watchScheme(): void {
        combineLatest([
            this._configService.config$,
            this._mediaWatcher.onMediaQueryChange$([
                '(prefers-color-scheme: dark)',
                '(prefers-color-scheme: light)',
            ]),
        ])
            .pipe(
                map(([config, mql]) => ({
                    scheme:
                        config.scheme === 'auto'
                            ? mql?.breakpoints?.['(prefers-color-scheme: dark)']
                                ? 'dark'
                                : 'light'
                            : config.scheme,
                    theme: config.theme as string,
                })),
                takeUntilDestroyed(this._destroyRef),
            )
            .subscribe(({ scheme, theme }) => {
                const body = this._document.body;
                if (!body) {
                    return;
                }

                body.classList.remove('light', 'dark');
                body.classList.add(scheme);

                Array.from(body.classList)
                    .filter((c) => c.startsWith('theme-'))
                    .forEach((c) => body.classList.remove(c));

                if (theme) {
                    body.classList.add(theme);
                }
            });
    }

    private _loadAuthenticatedUser(): void {
        this._userService.user$
            .pipe(takeUntilDestroyed(this._destroyRef))
            .subscribe((data: any) => {
                if (!data) {
                    return;
                }
                const fullName = [data.name, data.last_name].filter(Boolean).join(' ').trim();
                const roleId = data.permissions?.[0] ?? null;
                this.roleId.set(roleId);
                this.navigationItems.set(
                    roleId !== null ? this._navigationService.getNavigationByRole(roleId) : [],
                );
                this.user.set({
                    name: fullName || 'Usuario',
                    email: data.email ?? '',
                    employee_number: data.employee_number ?? '',
                    avatar: data.avatar ?? '',
                    must_change_password: data.must_change_password ?? false,
                });
            });
    }

    private async _loadPasskeyState(): Promise<void> {
        try {
            const supported = await this._passkeys.isAvailable();
            this.passkeySupported.set(supported);
            if (!supported) {
                console.warn('[PASSKEY] WebAuthn o autenticador no disponible');
                return;
            }
        } catch (error) {
            console.error('[PASSKEY] Error comprobando compatibilidad:', error);
            this.passkeySupported.set(false);
            return;
        }

        try {
            this.passkeyEnabled.set(await this._passkeys.isEnabled());
        } catch (error) {
            console.error('[PASSKEY] Error consultando /status:', error);
            this.passkeyEnabled.set(this._passkeys.hasLocalPasskey());
        }
    }
}