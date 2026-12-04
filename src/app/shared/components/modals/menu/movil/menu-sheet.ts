import { ChangeDetectionStrategy, Component, output } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

@Component({
    selector: 'menu-sheet',
    templateUrl: './menu-sheet.html',
    styleUrl: './menu-sheet.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [MatIconModule],
})
export class MenuSheet {
    readonly closed = output<void>();
}