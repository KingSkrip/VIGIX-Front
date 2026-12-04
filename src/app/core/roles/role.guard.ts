import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { UserService } from 'app/core/auth/services/users/user.service';
import { filter, map, take } from 'rxjs';

export const roleGuard =
    (allowed: number[]): CanActivateFn =>
    () => {
        const router = inject(Router);

        return inject(UserService).user$.pipe(
            filter((u: any) => !!u),
            take(1),
            map((u: any) =>
                allowed.includes(u.permissions?.[0])
                    ? true
                    : router.createUrlTree(['/dashboard']),
            ),
        );
    };