import { Route } from '@angular/router';

import { NoAuthGuard } from './core/auth/guards/noAuth.guard';
import { AuthGuard } from './core/auth/guards/auth.guard';
import { LayoutComponent } from './layout/layout.component';
import { RoleEnum } from './core/roles/dataroles';
import { roleGuard } from './core/roles/role.guard';

export const appRoutes: Route[] = [
    { path: '', pathMatch: 'full', redirectTo: 'sign-in' },
    { path: 'signed-in-redirect', pathMatch: 'full', redirectTo: 'dashboard' },

    {
        path: '',
        canActivate: [NoAuthGuard],
        canActivateChild: [NoAuthGuard],
        children: [
            {
                path: 'sign-in',
                loadChildren: () => import('app/modules/auth/sign-in/sign-in.routes'),
            },
        ],
    },

    {
        path: '',
        canActivate: [AuthGuard],
        canActivateChild: [AuthGuard],
        component: LayoutComponent,
        children: [
            // Todos
            {
                path: 'dashboard',
                loadChildren: () => import('app/modules/dashboard/dashboard.routes'),
            },

            // Superadmin
            {
                path: 'devices',
                canActivate: [roleGuard([RoleEnum.SUPERADMIN])],
                loadChildren: () => import('app/modules/devices/devices.routes'),
            },

            // Superadmin + Admin
            {
                path: 'users',
                canActivate: [roleGuard([RoleEnum.SUPERADMIN, RoleEnum.ADMIN])],
                loadChildren: () => import('app/modules/users/users.routes'),
            },
            {
                path: 'company',
                canActivate: [roleGuard([RoleEnum.SUPERADMIN, RoleEnum.ADMIN])],
                loadChildren: () => import('app/modules/company/company.routes'),
            },
            {
                path: 'roles',
                canActivate: [roleGuard([RoleEnum.SUPERADMIN])],
                loadChildren: () => import('app/modules/role/role.routes'),
            },

            {
                path: 'wings',
                canActivate: [roleGuard([RoleEnum.SUPERADMIN, RoleEnum.ADMIN])],
                loadChildren: () => import('app/modules/wing/wing.routes'),
            },
            {
                path: 'qrpoint',
                canActivate: [roleGuard([RoleEnum.SUPERADMIN, RoleEnum.ADMIN])],
                loadChildren: () => import('app/modules/qrpoint/qrpoint.routes'),
            },
            {
                path: 'userssessions',
                canActivate: [roleGuard([RoleEnum.SUPERADMIN, RoleEnum.ADMIN])],
                loadChildren: () => import('app/modules/users/sessions/users-sessions.routes'),
            },
            {
                path: 'shifts',
                canActivate: [roleGuard([RoleEnum.SUPERADMIN, RoleEnum.ADMIN])],
                loadChildren: () => import('app/modules/shift/shift.routes')
            },
            {
                path: 'shifts',
                canActivate: [roleGuard([RoleEnum.SUPERADMIN, RoleEnum.ADMIN])],
                loadChildren: () => import('app/modules/shift/shift.routes')
            },

            {
                path: 'guard',
                canActivate: [roleGuard([RoleEnum.SUPERADMIN, RoleEnum.ADMIN])],
                loadChildren: () => import('app/modules/assignment/guard/guard-assignment.routes')
            },

                        {
                path: 'su',
                canActivate: [roleGuard([RoleEnum.SUPERADMIN, RoleEnum.ADMIN])],
                loadChildren: () => import('app/modules/assignment/supervisor/su-assignment.routes')
            },
            // // Superadmin + Admin
            // {
            //     path: 'usuarios',
            //     canActivate: [roleGuard([RoleEnum.SUPERADMIN, RoleEnum.ADMIN])],
            //     loadChildren: () => import('app/modules/usuarios/usuarios.routes'),
            // },

            // // Admin + Jefe + Supervisor
            // {
            //     path: 'personal',
            //     canActivate: [roleGuard([RoleEnum.ADMIN, RoleEnum.JEFE, RoleEnum.SUPERVISOR])],
            //     loadChildren: () => import('app/modules/personal/personal.routes'),
            // },

            // // Admin + Jefe + Guardia
            // {
            //     path: 'checador',
            //     canActivate: [roleGuard([RoleEnum.ADMIN, RoleEnum.JEFE, RoleEnum.GUARDIA])],
            //     loadChildren: () => import('app/modules/checador/checador.routes'),
            // },

            // // Admin + Jefe
            // {
            //     path: 'reportes',
            //     canActivate: [roleGuard([RoleEnum.ADMIN, RoleEnum.JEFE])],
            //     loadChildren: () => import('app/modules/reportes/reportes.routes'),
            // },

            // // Jefe + Supervisor + Guardia
            // {
            //     path: 'incidencias',
            //     canActivate: [
            //         roleGuard([RoleEnum.JEFE, RoleEnum.SUPERVISOR, RoleEnum.GUARDIA]),
            //     ],
            //     loadChildren: () => import('app/modules/incidencias/incidencias.routes'),
            // },

            // // Supervisor + Guardia
            // {
            //     path: 'rondines',
            //     canActivate: [roleGuard([RoleEnum.SUPERVISOR, RoleEnum.GUARDIA])],
            //     loadChildren: () => import('app/modules/rondines/rondines.routes'),
            // },

            // Todos menos guardia
            // {
            //     path: 'agenda',
            //     canActivate: [
            //         roleGuard([
            //             RoleEnum.SUPERADMIN,
            //             RoleEnum.ADMIN,
            //             RoleEnum.JEFE,
            //             RoleEnum.SUPERVISOR,
            //         ]),
            //     ],
            //     loadChildren: () => import('app/modules/agenda/agenda.routes'),
            // },
        ],
    },

    { path: '**', redirectTo: 'sign-in' },
];