
import { HttpClient } from '@angular/common/http';
import {
    inject,
    Inject,
    Injectable,
    PLATFORM_ID,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

import {
    catchError,
    finalize,
    from,
    map,
    Observable,
    of,
    shareReplay,
    switchMap,
    throwError,
} from 'rxjs';
import { APP_CONFIG } from 'app/core/config/app-config';
import { PasskeyService } from '../../auth/passkey.service';

@Injectable({ providedIn: 'root' })
export class Notificationsservice {
    private _authenticated = false;
    private apiUrl = APP_CONFIG.apiUrl;
    private _passkey = inject(PasskeyService);
    private _checkInFlight$: Observable<boolean> | null = null;
    private _signOutInFlight$: Observable<boolean> | null = null;

    constructor(
        private _httpClient: HttpClient,
        @Inject(PLATFORM_ID) platformId: Object,
    ) {
       
    }

 
}
