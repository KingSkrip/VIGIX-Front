export interface AuthUserData {
    name: string;
    last_name?: string;
    email: string;
    employee_number?: string;
    must_change_password?: boolean;
    avatar?: string;
    company?: {
        name: string;
        slug: string;
        timezone: string;
    };
}

export interface AuthUserPayload {
    success?: boolean;
    data?: {
        user: AuthUserData;
        permissions?: number[];
        subpermissions?: number[];
    };
    user?: AuthUserData; 
}