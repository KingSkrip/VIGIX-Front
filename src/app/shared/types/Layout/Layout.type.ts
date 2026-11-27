export interface LayoutUser {
    id?: number;
    name: string;
    email: string;
    employee_number?: string;
    avatar?: string;
    must_change_password?: boolean;
}

export interface LayoutNotification {
    id: string;
    title: string;
    description: string;
    time: string;
    read: boolean;
}

export interface LayoutMenuLink {
    label: string;
    route: string;
    icon: string;
}
