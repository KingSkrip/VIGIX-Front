import { DatePipe } from '@angular/common';
import {
    ChangeDetectionStrategy,
    Component,
    computed,
    DestroyRef,
    inject,
    OnInit,
    signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { apiError } from 'app/shared/Utils/http-error';
import { StatusFilter } from 'app/shared/types/common/common.types';
import {
    QrPoint,
    QrPointFilters,
    QRPointService,
    QrPointWingOption,
    QrTokenResponse,
} from 'app/core/auth/services/qrpoint/qrpoint.service';
import { FormsQRPointComponent, QrPointFormSaved } from 'app/shared/components/modals/qrpointmanagement/forms/formsqrpointmodal';
import { QrPointActionDone, QRQRPointComponent, ReasonAction } from 'app/shared/components/modals/qrpointmanagement/qr/qrpointmodal';
import { DetailsQRPointComponent } from 'app/shared/components/modals/qrpointmanagement/details/detailsqrpointmodal';
import { QRTokenComponent } from 'app/shared/components/modals/qrpointmanagement/token/qrtokenqrpoint';


@Component({
    selector: 'patrol-esxeptions',
    standalone: true,
    imports: [
        FormsModule,
        MatIconModule,
    ],
    templateUrl: './patrol-exceptions.html',
    styleUrl: './patrol-exceptions.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PatrolExeptionsComponent  {

}