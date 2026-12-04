import { HttpErrorResponse } from '@angular/common/http';

export function apiError(err: unknown): string {
    if (err instanceof HttpErrorResponse) {
        const errors = err.error?.errors;
        if (errors) {
            return Object.values(errors).flat().join(' ');
        }
        return err.error?.message ?? 'Error de conexión con el servidor.';
    }
    return 'Ocurrió un error inesperado.';
}