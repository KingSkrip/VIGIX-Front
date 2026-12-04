import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
    selector: 'perfil-sheet',
    templateUrl: './perfil-sheet.html',
    styleUrl: './perfil-sheet.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PerfilSheet {}