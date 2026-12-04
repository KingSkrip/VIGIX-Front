import {
    ChangeDetectionStrategy,
    Component,
    computed,
    input,
    OnInit,
    output,
    signal,
} from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import QRCode from 'qrcode';
import { QrTokenResponse } from 'app/core/auth/services/qrpoint/qrpoint.service';

@Component({
    selector: 'qrpoint-token-modal',
    standalone: true,
    imports: [MatIconModule],
    templateUrl: './qrtokenqrpoint.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: 'contents' },
})
export class QRTokenComponent implements OnInit {
    // ---------- Inputs / Outputs ----------
    /** Respuesta del API con el token en claro. */
    readonly response = input.required<QrTokenResponse>();

    readonly closed = output<void>();
    /** Para mostrar avisos de error en el padre (toast). */
    readonly notice = output<{ type: 'success' | 'error'; text: string }>();

    // ---------- Estado ----------
    readonly dataUrl = signal('');
    readonly tokenCopied = signal(false);

    /** Misma forma que usaba el template (iss.point, iss.token, iss.dataUrl, iss.message). */
    readonly iss = computed(() => {
        const res = this.response();
        return {
            point: res.data,
            token: res.qr_token,
            message: res.message,
            dataUrl: this.dataUrl(),
        };
    });

    // ---------- Lifecycle ----------
    async ngOnInit(): Promise<void> {
        try {
            const url = await QRCode.toDataURL(this.response().qr_token, {
                errorCorrectionLevel: 'H',
                margin: 2,
                width: 512,
            });
            this.dataUrl.set(url);
        } catch {
            // Sin QR dibujado igual se muestra el token: es la única oportunidad de verlo.
            this.notice.emit({
                type: 'error',
                text: 'No se pudo dibujar el QR. Copia el token antes de cerrar.',
            });
        }
    }

    // ---------- Acciones ----------
    downloadQr(): void {
        const { dataUrl, point } = this.iss();

        if (!dataUrl) {
            return;
        }

        const link = document.createElement('a');
        link.href = dataUrl;
        link.download = `${point.code}.png`;
        link.click();
    }

    printQr(): void {
        const issued = this.iss();

        if (!issued.dataUrl) {
            return;
        }

        const win = window.open('', '_blank', 'width=480,height=640');
        if (!win) {
            this.notice.emit({ type: 'error', text: 'El navegador bloqueó la ventana de impresión.' });
            return;
        }

        const esc = (s: string) =>
            s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

        win.document.write(`<!doctype html>
<html><head><title>${esc(issued.point.code)}</title>
<style>
  body{font-family:system-ui,sans-serif;text-align:center;margin:24px}
  img{width:320px;height:320px}
  h1{font-size:20px;margin:12px 0 4px}
  p{margin:2px 0;color:#444}
</style></head>
<body>
  <img src="${issued.dataUrl}" alt="QR">
  <h1>${esc(issued.point.name)}</h1>
  <p>${esc(issued.point.code)}</p>
  <p>${esc(issued.point.wing.name)}</p>
  <script>window.onload=function(){window.print();}<\/script>
</body></html>`);
        win.document.close();
    }

    async copyToken(): Promise<void> {
        try {
            await navigator.clipboard.writeText(this.iss().token);
            this.tokenCopied.set(true);
        } catch {
            this.notice.emit({
                type: 'error',
                text: 'No se pudo copiar. Selecciona el token y cópialo a mano.',
            });
        }
    }

    /** Descarta el token. Ya no se puede volver a consultar. */
    closeIssued(): void {
        this.closed.emit();
    }
}