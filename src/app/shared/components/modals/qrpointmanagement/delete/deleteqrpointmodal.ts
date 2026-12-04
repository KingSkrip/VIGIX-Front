import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

@Component({
    selector: 'qrpoint-forms-modal',
    standalone: true,
    imports: [MatIconModule],
    templateUrl: './deleteqrpointmodal.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: {
    },
})
export class DeleteQRPointComponent {

}