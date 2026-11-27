import { Injectable } from '@angular/core';

export type DisplayMode = 'browser' | 'standalone' | 'minimal-ui' | 'fullscreen';

export interface DeviceInfo {
    uuid: string;
    name: string;
    brand: string;
    model: string;
    device_type: 'desktop' | 'mobile' | 'tablet';
    operating_system: string;
    os_version: string;
    browser: string;
    browser_version: string;
    app_version: string;
    platform: string;
    display_mode: DisplayMode;
    metadata: {
        user_agent: string;
        language: string;
        screen: string;
    };
}

const STORAGE_KEY = 'vigix_device_uuid';
const IDB_NAME = 'vigix';
const IDB_STORE = 'kv';

@Injectable({ providedIn: 'root' })
export class DeviceInfoService {

    async getDeviceInfo(): Promise<DeviceInfo> {
        const ua = navigator.userAgent;
        const uaData = (navigator as any).userAgentData;

        const uuid = await this.getStableUuid();

        // Sistema operativo.
        let operatingSystem = 'Unknown';
        let osVersion = 'Unknown';

        if (/Windows NT 10/.test(ua)) {
            operatingSystem = 'Windows';
            osVersion = '10/11';
        } else if (/Windows NT 6.3/.test(ua)) {
            operatingSystem = 'Windows';
            osVersion = '8.1';
        } else if (/Android/.test(ua)) {
            operatingSystem = 'Android';
        } else if (/iPhone|iPad|iPod/.test(ua)) {
            operatingSystem = 'iOS';
        } else if (/Mac OS X/.test(ua)) {
            operatingSystem = 'macOS';
        } else if (/Linux/.test(ua)) {
            operatingSystem = 'Linux';
        }

        // Navegador.
        let browser = 'Unknown';
        let browserVersion = 'Unknown';

        const browserPatterns = [
            { name: 'Edge', regex: /Edg\/([\d.]+)/ },
            { name: 'Opera', regex: /OPR\/([\d.]+)/ },
            { name: 'Chrome', regex: /Chrome\/([\d.]+)/ },
            { name: 'Firefox', regex: /Firefox\/([\d.]+)/ },
            { name: 'Safari', regex: /Version\/([\d.]+).*Safari/ },
        ];

        for (const item of browserPatterns) {
            const match = ua.match(item.regex);

            if (match) {
                browser = item.name;
                browserVersion = match[1];
                break;
            }
        }

        // Tipo de dispositivo.
        const isTablet =
            /iPad|Tablet/i.test(ua) ||
            (uaData?.mobile === false && /Android/i.test(ua));

        const isMobile =
            uaData?.mobile === true ||
            /Android|iPhone|iPod|Mobile/i.test(ua);

        const deviceType: 'desktop' | 'mobile' | 'tablet' = isTablet
            ? 'tablet'
            : isMobile
                ? 'mobile'
                : 'desktop';

        // Marca y modelo.
        let brand = 'Generic';
        let model = deviceType === 'desktop' ? 'Desktop' : 'Unknown';

        if (uaData) {
            try {
                const highEntropy = await uaData.getHighEntropyValues([
                    'model',
                    'platformVersion',
                    'fullVersionList',
                ]);

                model = highEntropy.model || model;
                osVersion = highEntropy.platformVersion || osVersion;

                const brands = highEntropy.fullVersionList ?? uaData.brands;

                if (brands?.length) {
                    brand = brands[0].brand;
                }
            } catch {
                // Se utilizan los datos disponibles del navegador.
            }
        }

        if (/Samsung/i.test(ua)) brand = 'Samsung';
        if (/iPhone|iPad|Macintosh/i.test(ua)) brand = 'Apple';

        return {
            uuid,
            name: `${operatingSystem} ${deviceType}`,
            brand,
            model,
            device_type: deviceType,
            operating_system: operatingSystem,
            os_version: osVersion,
            browser,
            browser_version: browserVersion,
            app_version: '1.0.0',
            platform: 'web',
            display_mode: this.getDisplayMode(),

            metadata: {
                user_agent: ua,
                language: navigator.language,
                screen: `${screen.width}x${screen.height}`,
            },
        };
    }

    /**
     * 'browser' en una pestaña normal; 'standalone' (o similar)
     * cuando la app está instalada como PWA.
     */
    getDisplayMode(): DisplayMode {
        // iOS Safari (PWA agregada a pantalla de inicio)
        if ((navigator as any).standalone === true) {
            return 'standalone';
        }

        const modes: DisplayMode[] = ['standalone', 'fullscreen', 'minimal-ui'];

        for (const mode of modes) {
            if (window.matchMedia(`(display-mode: ${mode})`).matches) {
                return mode;
            }
        }

        return 'browser';
    }

    // ---------------------------------------------------------------
    // UUID estable: localStorage + IndexedDB (se restauran entre sí)
    // ---------------------------------------------------------------

    private async getStableUuid(): Promise<string> {
        let fromLs: string | null = null;

        try {
            fromLs = localStorage.getItem(STORAGE_KEY);
        } catch {
            // localStorage bloqueado
        }

        const fromIdb = await this.idbGet(STORAGE_KEY).catch(() => null);

        const uuid = fromLs || fromIdb || crypto.randomUUID();

        // Restaura el que falte
        try {
            localStorage.setItem(STORAGE_KEY, uuid);
        } catch {
            // ignorar
        }

        await this.idbSet(STORAGE_KEY, uuid).catch(() => {});

        // Pide al navegador que no borre el almacenamiento solo
        try {
            await navigator.storage?.persist?.();
        } catch {
            // ignorar
        }

        return uuid;
    }

    private openDb(): Promise<IDBDatabase> {
        return new Promise((resolve, reject) => {
            const req = indexedDB.open(IDB_NAME, 1);
            req.onupgradeneeded = () => req.result.createObjectStore(IDB_STORE);
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => reject(req.error);
        });
    }

    private async idbGet(key: string): Promise<string | null> {
        const db = await this.openDb();

        return new Promise((resolve, reject) => {
            const req = db.transaction(IDB_STORE).objectStore(IDB_STORE).get(key);
            req.onsuccess = () => resolve((req.result as string) ?? null);
            req.onerror = () => reject(req.error);
        });
    }

    private async idbSet(key: string, value: string): Promise<void> {
        const db = await this.openDb();

        return new Promise((resolve, reject) => {
            const tx = db.transaction(IDB_STORE, 'readwrite');
            tx.objectStore(IDB_STORE).put(value, key);
            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error);
        });
    }
}