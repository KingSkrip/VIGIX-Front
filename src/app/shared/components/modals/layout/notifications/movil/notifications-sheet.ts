import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
    selector: 'notifications-sheet',
    templateUrl: './notifications-sheet.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styles: `
        @keyframes sheet-up { from { transform: translateY(100%); } to { transform: translateY(0); } }
        .sheet-up { animation: sheet-up 0.28s cubic-bezier(0.32, 0.72, 0, 1); }
        @media (prefers-reduced-motion: reduce) { .sheet-up { animation: none; } }
    `,
})
export class NotificationsSheet {}