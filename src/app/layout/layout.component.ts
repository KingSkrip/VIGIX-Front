import { DOCUMENT } from '@angular/common';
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
import { Router, RouterLink, RouterOutlet } from '@angular/router';
import { AuthService } from 'app/core/auth/services/auth/auth.service';
import { APP_ASSETS } from 'app/core/config/app-assets.config';
import { APP_CONFIG } from 'app/core/config/app-config';
import { combineLatest, finalize, map } from 'rxjs';
import { ConfigService } from '../core/auth/services/config/config.service';
import { MediaWatcherService } from '../core/auth/services/media-watcher';
import { LayoutMenuLink, LayoutNotification, LayoutUser } from 'app/shared/types/Layout/Layout.type';
import { AuthUserData, AuthUserPayload } from 'app/shared/types/Auth/Users.types';
import { UserService } from 'app/core/auth/services/users/user.service';
import { PasskeyService } from 'app/core/auth/services/auth/passkey.service';


@Component({
    selector: 'layout',
    templateUrl: './layout.component.html',
    encapsulation: ViewEncapsulation.None,
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [RouterOutlet, RouterLink, MatIconModule],
    host: { '(document:keydown.escape)': 'closeMenus()' },
})
export class LayoutComponent implements OnInit {
    private readonly _document = inject(DOCUMENT);
    private readonly _destroyRef = inject(DestroyRef);
    private readonly _router = inject(Router);
    private readonly _configService = inject(ConfigService);
    private readonly _mediaWatcher = inject(MediaWatcherService);
    private readonly _authService = inject(AuthService);
    private readonly _userService = inject(UserService);
    readonly appName = APP_CONFIG.appName;
    readonly assets = APP_ASSETS;
    readonly currentYear = new Date().getFullYear();
    private readonly _passkeys = inject(PasskeyService);
    readonly menuLinks: LayoutMenuLink[] = [
        { label: 'Configuración', route: '/settings', icon: 'heroicons_outline:cog-6-tooth' },
        { label: 'Ayuda y soporte', route: '/help', icon: 'heroicons_outline:question-mark-circle' },
    ];

    // ---------- Estado ----------
    readonly sidebarOpen = signal(false);
    readonly userMenuOpen = signal(false);
    readonly notificationsOpen = signal(false);
    readonly isSigningOut = signal(false);
    readonly user = signal<LayoutUser>({ name: 'Usuario', email: '', avatar: '' });




    readonly passkeySupported = signal(false);
    readonly passkeyEnabled = signal(false);
    readonly passkeyBusy = signal(false);
    readonly passkeyMessage = signal<{ type: 'ok' | 'error'; text: string } | null>(null);



    // TODO: reemplazar por tu servicio de notificaciones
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

    // ---------- Derivados ----------
    readonly unreadCount = computed(() => this.notifications().filter((n) => !n.read).length);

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
        this._loadPasskeyState();   // 👈 nueva
    }

    // ---------- Menú lateral ----------
    toggleSidebar(): void {
        this.sidebarOpen.update((open) => !open);
    }

    closeSidebar(): void {
        this.sidebarOpen.set(false);
    }

    // ---------- Menús del header ----------
    toggleUserMenu(): void {
        this.notificationsOpen.set(false);
        this.userMenuOpen.update((open) => !open);
    }

    toggleNotifications(): void {
        this.userMenuOpen.set(false);
        this.notificationsOpen.update((open) => !open);
    }

    closeMenus(): void {
        this.userMenuOpen.set(false);
        this.notificationsOpen.set(false);
    }

    // ---------- Notificaciones ----------
    markAsRead(id: string): void {
        this.notifications.update((list) =>
            list.map((n) => (n.id === id ? { ...n, read: true } : n)),
        );
    }

    markAllAsRead(): void {
        this.notifications.update((list) => list.map((n) => ({ ...n, read: true })));
    }

    // ---------- Sesión ----------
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

    // ---------- Privados ----------
    /** Aplica .light / .dark (y theme-*) al body según la configuración. */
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

                this.user.set({
                    name: fullName || 'Usuario',
                    email: data.email ?? '',
                    employee_number: data.employee_number ?? '',
                    avatar: data.avatar ?? '',
                    must_change_password: data.must_change_password ?? false,
                });
            });
    }

    // ---------- Huella ----------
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
                return; // canceló el diálogo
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

    // (privado)

    private async _loadPasskeyState(): Promise<void> {
        // 1. Comprobar compatibilidad del navegador
        try {
            const supported = await this._passkeys.isAvailable();

            // console.log('[PASSKEY] Navegador compatible:', supported);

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

        // 2. Consultar estado en el backend independientemente
        try {
            const enabled = await this._passkeys.isEnabled();

            // console.log('[PASSKEY] Huella registrada:', enabled);

            this.passkeyEnabled.set(enabled);
        } catch (error) {
            console.error('[PASSKEY] Error consultando /status:', error);

            // No ocultar el botón por un error del backend.
            this.passkeyEnabled.set(this._passkeys.hasLocalPasskey());
        }
    }

}