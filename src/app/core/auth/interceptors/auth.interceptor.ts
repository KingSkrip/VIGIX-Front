import {
    HttpErrorResponse,
    HttpEvent,
    HttpHandlerFn,
    HttpRequest,
} from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { EMPTY, Observable, catchError, throwError } from 'rxjs';

import { AuthService } from '../services/auth/auth.service';
import { AuthUtils } from '../types/users/auth.utils';

export const authInterceptor = (
    req: HttpRequest<unknown>,
    next: HttpHandlerFn,
): Observable<HttpEvent<unknown>> => {
    const authService = inject(AuthService);
    const router = inject(Router);

    // Login y logout pasan directo: el logout ya trae su propio header
    // y debe salir aunque el token esté caducado.
const isAuthEndpoint =
    req.url.includes('auth/login') ||
    req.url.includes('auth/logout') ||
    req.url.includes('auth/passkeys/login');

    if (isAuthEndpoint) {
        return next(req);
    }

    const forceSignOut = (): Observable<never> => {
        authService.signOut().subscribe(() => {
            router.navigateByUrl('/sign-in');
        });
        return EMPTY;
    };

    const token = authService.encrypt;

//     console.log('[AUTH DEBUG]', {
//     url: req.url,
//     tokenExists: !!token,
//     tokenLength: token?.length ?? 0,
//     authenticated: authService.authenticated,
// });

    // Token vencido: avisar al backend y no mandar el request
    if (token && AuthUtils.isTokenExpired(token)) {
        return forceSignOut();
    }

    const authReq = token
        ? req.clone({ headers: req.headers.set('Authorization', `Bearer ${token}`) })
        : req;

    return next(authReq).pipe(
        catchError((error) => {
            if (
    error instanceof HttpErrorResponse &&
    error.status === 401
) {
    const isPasskeyStatus = req.url.includes('/auth/passkeys/status');

    if (isPasskeyStatus) {
        console.error('[PASSKEY] Error de autenticación al consultar status');
        return throwError(() => error);
    }

    return forceSignOut();
}
            return throwError(() => error);
        }),
    );
};