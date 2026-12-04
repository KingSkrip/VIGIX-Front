export type ModuleState = 'all' | 'some' | 'none';

export interface RoleForm {
    name: string;
    description: string;
    is_active: boolean;
}
