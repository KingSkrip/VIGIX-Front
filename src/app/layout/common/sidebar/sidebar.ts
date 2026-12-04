import { Component, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { RouterModule } from '@angular/router';
import { NavigationItem } from 'src/components/navigation';

@Component({
    selector: 'app-sidebar',
    standalone: true,
    imports: [RouterModule, MatIconModule],
    templateUrl: './sidebar.html',
    styleUrl: './sidebar.scss',
})
export class Sidebar {
    navigation = input<NavigationItem[]>([]);
}