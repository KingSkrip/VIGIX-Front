// app/core/auth/roles/dataroles.ts

//*************************************************************
//                     Roles principales
//*************************************************************
export const Roles = {
  1: 'SUPERADMIN',
  2: 'ADMIN',
  3: 'JEFE',
  4: 'SUPERVISOR',
  5: 'GUARDIA',
};

export enum RoleEnum {
  SUPERADMIN = 1,
  ADMIN = 2,
  JEFE = 3,
  SUPERVISOR = 4,
  GUARDIA = 5,
}

//*************************************************************
//                     Subroles
//*************************************************************
export const SubRoles = {
  1: 'GERENTE',
  2: 'SUPERVISOR_OPERATIVO',
  3: 'SUPERVISOR_GENERAL',
  4: 'GUARDIA_ENCARGADO_DE_TURNO',
  5: 'SUADMIN',
  6: 'GUARDIA_ARMADO',
  7: 'GUARDIA_CASETERO',
  8: 'JEFE',
};

export enum SubRoleEnum {
  GERENTE = 1,
  SUPERVISOR_OPERATIVO = 2,
  SUPERVISOR_GENERAL = 3,
  GUARDIA_ENCARGADO_DE_TURNO = 4,
  SUADMIN = 5,
  GUARDIA_ARMADO = 6,
  GUARDIA_CASETERO = 7,
  JEFE = 8,
}
