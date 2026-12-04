/* eslint-disable */
import { NavigationItem } from '../index';

export const menuSuperadmin: NavigationItem[] = [
  {
    id: 'dashboards.inicio',
    title: 'Inicio',
    type: 'basic',
    icon: 'heroicons_outline:home',
    link: '/dashboard',
  },
  {
    id: 'users',
    title: 'Usuarios',
    type: 'basic',
    icon: 'heroicons_outline:users',
    link: '/users',
  },
  {
    id: 'devices',
    title: 'Dispositivos',
    type: 'basic',
    icon: 'heroicons_outline:computer-desktop',
    link: '/devices',
  },
  {
    id: 'empresas',
    title: 'Empresas',
    type: 'basic',
    icon: 'heroicons_outline:building-office-2',
    link: '/company',
  },
  {
    id: 'roles',
    title: 'Roles y permisos',
    type: 'basic',
    icon: 'heroicons_outline:shield-check',
    link: '/roles',
  },
  {
    id: 'wings',
    title: 'Alas',
    type: 'basic',
    icon: 'heroicons_outline:building-office',
    link: '/wings',
  },
  {
    id: 'qrpoint',
    title: 'Puntos QR',
    type: 'basic',
    icon: 'heroicons_outline:qr-code',
    link: '/qrpoint',
  },
  {
    id: 'sessions',
    title: 'Sesiones',
    type: 'basic',
    icon: 'heroicons_outline:computer-desktop',
    link: '/userssessions',
  },
  {
    id: 'shifts',
    title: 'Turnos',
    type: 'basic',
    icon: 'heroicons_outline:calendar-days',
    link: '/shifts',
  },
  {
    id: 'guard',
    title: 'Guardias',
    type: 'basic',
    icon: 'heroicons_outline:shield-check',
    link: '/guard',
  },
  {
    id: 'su',
    title: 'Supervisores',
    type: 'basic',
    icon: 'heroicons_outline:eye',
    link: '/su',
  },
];

export const menuAdmin: NavigationItem[] = [
  {
    id: 'dashboards.inicio',
    title: 'Inicio',
    type: 'basic',
    icon: 'heroicons_outline:home',
    link: '/dashboards/project',
  },
  {
    id: 'usuarios',
    title: 'Usuarios',
    type: 'basic',
    icon: 'heroicons_outline:users',
    link: '/usuarios',
  },
  {
    id: 'personal',
    title: 'Personal',
    type: 'basic',
    icon: 'heroicons_outline:user-group',
    link: '/personal',
  },
  {
    id: 'checador',
    title: 'Checador',
    type: 'basic',
    icon: 'heroicons_outline:clock',
    link: '/checador',
  },
  {
    id: 'reportes',
    title: 'Reportes',
    type: 'basic',
    icon: 'heroicons_outline:chart-bar',
    link: '/reportes',
  },
  {
    id: 'agenda',
    title: 'Agenda',
    type: 'basic',
    icon: 'heroicons_outline:calendar',
    link: '/apps/Agenda',
  },
];

export const menuJefe: NavigationItem[] = [
  {
    id: 'dashboards.inicio',
    title: 'Inicio',
    type: 'basic',
    icon: 'heroicons_outline:home',
    link: '/dashboards/project',
  },
  {
    id: 'personal',
    title: 'Personal',
    type: 'basic',
    icon: 'heroicons_outline:user-group',
    link: '/personal',
  },
  {
    id: 'checador',
    title: 'Checador',
    type: 'basic',
    icon: 'heroicons_outline:clock',
    link: '/checador',
  },
  {
    id: 'incidencias',
    title: 'Incidencias',
    type: 'basic',
    icon: 'heroicons_outline:exclamation-circle',
    link: '/incidencias',
  },
  {
    id: 'reportes',
    title: 'Reportes',
    type: 'basic',
    icon: 'heroicons_outline:chart-bar',
    link: '/reportes',
  },
  {
    id: 'agenda',
    title: 'Agenda',
    type: 'basic',
    icon: 'heroicons_outline:calendar',
    link: '/apps/Agenda',
  },
];

export const menuSupervisor: NavigationItem[] = [
  {
    id: 'dashboards.inicio',
    title: 'Inicio',
    type: 'basic',
    icon: 'heroicons_outline:home',
    link: '/dashboards/project',
  },
  {
    id: 'rondines',
    title: 'Rondines',
    type: 'basic',
    icon: 'heroicons_outline:map',
    link: '/rondines',
  },
  {
    id: 'personal',
    title: 'Personal',
    type: 'basic',
    icon: 'heroicons_outline:user-group',
    link: '/personal',
  },
  {
    id: 'incidencias',
    title: 'Incidencias',
    type: 'basic',
    icon: 'heroicons_outline:exclamation-circle',
    link: '/incidencias',
  },
  {
    id: 'agenda',
    title: 'Agenda',
    type: 'basic',
    icon: 'heroicons_outline:calendar',
    link: '/apps/Agenda',
  },
];

export const menuGuardia: NavigationItem[] = [
  {
    id: 'dashboards.inicio',
    title: 'Inicio',
    type: 'basic',
    icon: 'heroicons_outline:home',
    link: '/dashboards/project',
  },
  {
    id: 'checador',
    title: 'Mi asistencia',
    type: 'basic',
    icon: 'heroicons_outline:clock',
    link: '/checador',
  },
  {
    id: 'rondines',
    title: 'Rondines',
    type: 'basic',
    icon: 'heroicons_outline:map',
    link: '/rondines',
  },
  {
    id: 'incidencias',
    title: 'Incidencias',
    type: 'basic',
    icon: 'heroicons_outline:exclamation-circle',
    link: '/incidencias',
  },
];

