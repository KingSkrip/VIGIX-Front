import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

import {
    startRegistration,
    startAuthentication,
    browserSupportsWebAuthn,
    platformAuthenticatorIsAvailable,
} from '@simplewebauthn/browser';

import { APP_CONFIG } from 'app/core/config/app-config';

@Injectable({ providedIn: 'root' })
export class PasskeyService {
    private http = inject(HttpClient);
    private base = `${APP_CONFIG.apiUrl}auth/passkeys/`;
    private readonly FLAG = 'vigix_passkey_enabled';

async isAvailable(): Promise<boolean> {
    const webAuthn = browserSupportsWebAuthn();
    const platform = await platformAuthenticatorIsAvailable();

    // console.log('[PASSKEY] WebAuthn:', webAuthn);
    // console.log('[PASSKEY] Platform Authenticator:', platform);
    // console.log('[PASSKEY] Secure Context:', window.isSecureContext);

    return webAuthn && platform;
}

    /** ¿Este navegador/dispositivo ya activó huella? (para mostrar el botón en el login) */
    hasLocalPasskey(): boolean {
        return localStorage.getItem(this.FLAG) === '1';
    }

    async register(name?: string) {
        const options = await firstValueFrom(
            this.http.post<any>(`${this.base}register/options`, {})
        );
        const credential = await startRegistration({ optionsJSON: options });
        const resp = await firstValueFrom(
            this.http.post(`${this.base}register`, { credential, name })
        );
        localStorage.setItem(this.FLAG, '1');
        return resp;
    }

    async login(device: { uuid: string;[k: string]: any }) {
        const { challenge_id, options } = await firstValueFrom(
            this.http.post<any>(`${this.base}login/options`, {})
        );
        const credential = await startAuthentication({ optionsJSON: options });
        return firstValueFrom(
            this.http.post<any>(`${this.base}login`, { challenge_id, credential, device })
        );
    }

    /** Pregunta al backend si ESTE dispositivo tiene huella activa y sincroniza el flag local */
    async isEnabled(): Promise<boolean> {
        const r = await firstValueFrom(this.http.get<any>(`${this.base}status`));
        const enabled = !!r?.enabled;

        if (enabled) {
            localStorage.setItem(this.FLAG, '1');
        } else {
            localStorage.removeItem(this.FLAG);
        }
        return enabled;
    }

    async disable() {
        const resp = await firstValueFrom(this.http.post(`${this.base}disable`, {}));
        localStorage.removeItem(this.FLAG);
        return resp;
    }
}