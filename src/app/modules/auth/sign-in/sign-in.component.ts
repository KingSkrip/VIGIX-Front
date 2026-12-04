import {
    ChangeDetectorRef,
    Component,
    ElementRef,
    OnDestroy,
    OnInit,
    ViewChild,
    inject,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import {
    FormBuilder,
    ReactiveFormsModule,
    Validators,
} from '@angular/forms';
import { finalize, firstValueFrom } from 'rxjs';
import { AuthService } from '../../../core/auth/services/auth/auth.service';
import { APP_ASSETS } from 'app/core/config/app-assets.config';
import { MatIconModule } from '@angular/material/icon';
import { APP_CONFIG } from 'app/core/config/app-config';
import { PasskeyService } from 'app/core/auth/services/auth/passkey.service';

type SignInMethod = 'password' | 'biometric' | 'qr';

@Component({
    selector: 'app-sign-in',
    standalone: true,
    imports: [
        ReactiveFormsModule,
        RouterLink,
        MatIconModule
    ],
    templateUrl: './sign-in.component.html',
    styleUrl: './sign-in.component.scss',
})
export class SignInComponent implements OnInit, OnDestroy {

    private readonly _formBuilder = inject(FormBuilder);
    private readonly _authService = inject(AuthService);
    private readonly _router = inject(Router);
    private readonly _cdr = inject(ChangeDetectorRef);
    private readonly _passkeys = inject(PasskeyService);
    private readonly _passwordMethod = { id: 'password' as SignInMethod, label: 'Clave', icon: 'heroicons_outline:lock-closed' };
    private readonly _biometricMethod = { id: 'biometric' as SignInMethod, label: 'Huella', icon: 'heroicons_outline:finger-print' };

    canUsePasskey = false;
    @ViewChild('video') private _videoRef?: ElementRef<HTMLVideoElement>;
    readonly appConfig = APP_CONFIG;
    readonly appName = APP_CONFIG.appName;
    readonly currentYear = new Date().getFullYear();
    readonly assets = APP_ASSETS;
    method: SignInMethod = 'password';
    loading = false;
    showPassword = false;
    showAlert = false;
    alertMessage = '';

    biometricSupported = false;
    cameraActive = false;

    private _stream?: MediaStream;
    private _scanFrame?: number;

    signInForm = this._formBuilder.nonNullable.group({
        email: ['', [Validators.required, Validators.email]],
        password: ['', Validators.required],
        rememberMe: [false],
    });

    // ------------------------------------------------------------
    // Ciclo de vida
    // ------------------------------------------------------------
    async ngOnInit(): Promise<void> {
        // El flag es síncrono (localStorage), así que elegimos el método
        // antes del await y evitamos el parpadeo de Clave -> Huella.
        if (this._passkeys.hasLocalPasskey()) {
            this.method = 'biometric';
        }

        try {
            this.biometricSupported = await this._passkeys.isAvailable();
            this.canUsePasskey = this.biometricSupported && this._passkeys.hasLocalPasskey();
        } catch {
            this.biometricSupported = false;
            this.canUsePasskey = false;
        }

        // Si al final no se puede usar la huella, regresamos a contraseña.
        if (!this.canUsePasskey) {
            this.method = 'password';
        }

        this._cdr.markForCheck();
    }

    ngOnDestroy(): void {
        this.stopQrScan();
    }

    // ------------------------------------------------------------
    // Cambio de método
    // ------------------------------------------------------------
    setMethod(method: SignInMethod): void {
        if (this.method === method) return;

        this.method = method;
        this.showAlert = false;

        // La cámara solo vive mientras la pestaña QR esté activa.
        if (method !== 'qr') {
            this.stopQrScan();
        }
    }

    // ------------------------------------------------------------
    // 1) Correo + contraseña
    // ------------------------------------------------------------
    async signIn(replaceSession = false): Promise<void> {
        if (this.signInForm.invalid) {
            this.signInForm.markAllAsTouched();
            return;
        }

        if (this.loading) return;

        this.loading = true;
        this.showAlert = false;

        try {
            await firstValueFrom(
                this._authService.signIn(this.signInForm.getRawValue(), replaceSession)
            );
        } catch (error: any) {
            const code = error?.error?.code;

            this.loading = false;
            this._cdr.markForCheck();

            // Ya hay una sesión abierta en otro navegador/dispositivo
            if (code === 'SESSION_ALREADY_ACTIVE') {
                const ok = confirm(
                    'Ya tienes una sesión abierta en otro navegador o dispositivo.\n\n' +
                    '¿Quieres cerrarla y entrar aquí?'
                );

                if (ok) {
                    // No reseteamos la contraseña: la reutilizamos
                    await this.signIn(true);
                }
                return;
            }

            if (code === 'PWA_REQUIRED') {
                this._showError('Debes ingresar desde la aplicación instalada.');
            } else {
                this._showError(
                    error?.error?.message ?? 'Usuario o contraseña incorrectos.'
                );
            }

            this.signInForm.controls.password.reset();
            this._cdr.markForCheck();
            return;
        }

        // Login correcto: intentamos activar la huella (si aplica).
        await this._enrollPasskeyIfNeeded();

        this.loading = false;
        this._router.navigateByUrl('/dashboard');
    }

    // ------------------------------------------------------------
    // Registro de passkey después de un login exitoso
    // ------------------------------------------------------------
    private async _enrollPasskeyIfNeeded(): Promise<void> {
        // El dispositivo no soporta huella/rostro: nada que hacer
        if (!this.biometricSupported) return;

        try {
            // Ya autenticados, le preguntamos al backend si ESTE dispositivo
            // ya tiene passkey (sincroniza el flag local de paso).
            const enabled = await this._passkeys.isEnabled();
            if (enabled) return;

            await this._passkeys.register(this._deviceName());
        } catch (error: any) {
            // Canceló el diálogo de huella: no pasa nada
            if (error?.name === 'NotAllowedError') return;

            // Cualquier otro error no debe bloquear el acceso
            console.warn('[PASSKEY] No se pudo registrar:', error);
        }
    }

    private _deviceName(): string {
        const ua = navigator.userAgent;
        if (/android/i.test(ua)) return 'Android';
        if (/iphone|ipad/i.test(ua)) return 'iPhone / iPad';
        if (/windows/i.test(ua)) return 'Windows';
        if (/mac/i.test(ua)) return 'Mac';
        return 'Dispositivo';
    }

    // ------------------------------------------------------------
    // 2) Huella / rostro / patrón del teléfono (WebAuthn / Passkeys)
    //
    //    El teléfono guarda la clave privada y la desbloquea con la
    //    huella o el patrón. Al servidor solo llega una firma, nunca
    //    datos biométricos.
    //
    //    Flujo (requiere backend):
    //      a) GET  /auth/webauthn/options  -> challenge + allowCredentials
    //      b) navigator.credentials.get()  -> firma
    //      c) POST /auth/webauthn/verify   -> token de sesión
    //
    //    El registro (navigator.credentials.create) se hace una vez
    //    desde el perfil del guardia, ya autenticado.
    // ------------------------------------------------------------
    async signInWithBiometric(): Promise<void> {
        if (this.loading || !this.canUsePasskey) return;

        this.loading = true;
        this.showAlert = false;

        try {
            await firstValueFrom(this._authService.signInWithPasskey());
            this._router.navigateByUrl('/dashboard');
        } catch (error: any) {
            // Canceló el diálogo de huella: no es error
            if (error?.name === 'NotAllowedError') return;

            this._showError(
                error?.error?.message ??
                'No pudimos validar tu huella. Intenta de nuevo o usa tu contraseña.'
            );
        } finally {
            this.loading = false;
            this._cdr.markForCheck();
        }
    }

    // ------------------------------------------------------------
    // 3) Código QR del gafete
    // ------------------------------------------------------------
    async startQrScan(): Promise<void> {

        this.showAlert = false;

        // BarcodeDetector: Chrome / Edge / Android. Safari iOS aún no.
        // Si necesitas iOS, agrega una librería (p. ej. @zxing/browser o jsQR).
        const Detector = (window as any).BarcodeDetector;

        if (!Detector) {
            this._showError('Tu navegador no soporta el escaneo QR. Usa tu contraseña o huella.');
            return;
        }

        try {
            this._stream = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: { ideal: 'environment' } },
                audio: false,
            });
        } catch {
            this._showError('No pudimos acceder a la cámara. Revisa los permisos del navegador.');
            return;
        }

        const video = this._videoRef?.nativeElement;
        if (!video) return;

        video.srcObject = this._stream;
        await video.play();

        this.cameraActive = true;
        this._cdr.markForCheck();

        const detector = new Detector({ formats: ['qr_code'] });

        const tick = async () => {
            if (!this.cameraActive) return;

            try {
                const codes = await detector.detect(video);
                if (codes.length > 0) {
                    this.stopQrScan();
                    this._handleQrCode(codes[0].rawValue);
                    return;
                }
            } catch {
                // frame no listo todavía, seguimos intentando
            }

            this._scanFrame = requestAnimationFrame(tick);
        };

        this._scanFrame = requestAnimationFrame(tick);
    }

    stopQrScan(): void {
        if (this._scanFrame) {
            cancelAnimationFrame(this._scanFrame);
            this._scanFrame = undefined;
        }

        this._stream?.getTracks().forEach((track) => track.stop());
        this._stream = undefined;

        const video = this._videoRef?.nativeElement;
        if (video) video.srcObject = null;

        this.cameraActive = false;
    }

    private _handleQrCode(code: string): void {
        this.loading = true;

        // TODO: conectar con el backend, por ejemplo:
        // this._authService.signInWithQr(code)
        //     .pipe(finalize(() => (this.loading = false)))
        //     .subscribe({
        //         next: () => this._router.navigateByUrl('/dashboard'),
        //         error: () => this._showError('Código QR inválido o vencido.'),
        //     });

        // console.log('QR leído:', code);
        this.loading = false;
        this._showError('El acceso con QR aún no está habilitado en el servidor.');
        this._cdr.markForCheck();
    }

    // ------------------------------------------------------------
    // Utilidad
    // ------------------------------------------------------------
    private _showError(message: string): void {
        this.alertMessage = message;
        this.showAlert = true;
    }


    get methods(): { id: SignInMethod; label: string; icon: string }[] {
        return this.canUsePasskey
            ? [this._biometricMethod, this._passwordMethod]
            : [this._passwordMethod, this._biometricMethod];
    }
}