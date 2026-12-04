import { Injectable } from '@angular/core';

import { BehaviorSubject, Observable } from 'rxjs';
import { NavigationItem } from './navigation.types';
import { RoleEnum, SubRoleEnum } from '../../app/core/roles/dataroles';
import { menuAdmin, menuGuardia, menuJefe, menuSuperadmin, menuSupervisor } from './dataroles/data';

@Injectable({ providedIn: 'root' })
export class NavigationService {
  private _componentRegistry: Map<string, any> = new Map();
  private _navigationStore: Map<string, NavigationItem[]> = new Map();

  private _onNavigationChanged: BehaviorSubject<{ key: string; navigation: NavigationItem[] }> =
    new BehaviorSubject<{ key: string; navigation: NavigationItem[] }>({
      key: '',
      navigation: [],
    });

  public onNavigationChanged$: Observable<{ key: string; navigation: NavigationItem[] }> =
    this._onNavigationChanged.asObservable();

  // -----------------------------------------------------------------------------------------------------
  // @ Public methods
  // -----------------------------------------------------------------------------------------------------

  /**
   * Register navigation component
   *
   * @param name
   * @param component
   */
  registerComponent(name: string, component: any): void {
    this._componentRegistry.set(name, component);
  }

  /**
   * Deregister navigation component
   *
   * @param name
   */
  deregisterComponent(name: string): void {
    this._componentRegistry.delete(name);
  }

  /**
   * Get navigation component from the registry
   *
   * @param name
   */
  getComponent<T>(name: string): T {
    return this._componentRegistry.get(name);
  }

  /**
   * Store the given navigation with the given key
   *
   * @param key
   * @param navigation
   */
  storeNavigation(key: string, navigation: NavigationItem[]): void {
    this._navigationStore.set(key, navigation);

    // Emitir el cambio con estructura correcta
    this._onNavigationChanged.next({ key, navigation });
  }
  /**
   * Get navigation from storage by key
   *
   * @param key
   */
  getNavigation(key: string): NavigationItem[] {
    return this._navigationStore.get(key) ?? [];
  }

  /**
   * Delete the navigation from the storage
   *
   * @param key
   */
  deleteNavigation(key: string): void {
    // Check if the navigation exists
    if (!this._navigationStore.has(key)) {
      console.warn(`Navigation with the key '${key}' does not exist in the store.`);
    }

    // Delete from the storage
    this._navigationStore.delete(key);
  }

  /**
   * Utility function that returns a flattened
   * version of the given navigation array
   *
   * @param navigation
   * @param flatNavigation
   */
  getFlatNavigation(
    navigation: NavigationItem[],
    flatNavigation: NavigationItem[] = [],
  ): NavigationItem[] {
    for (const item of navigation) {
      if (item.type === 'basic') {
        flatNavigation.push(item);
        continue;
      }

      if (item.type === 'aside' || item.type === 'collapsable' || item.type === 'group') {
        if (item.children) {
          this.getFlatNavigation(item.children, flatNavigation);
        }
      }
    }

    return flatNavigation;
  }

  /**
   * Utility function that returns the item
   * with the given id from given navigation
   *
   * @param id
   * @param navigation
   */
  getItem(id: string, navigation: NavigationItem[]): NavigationItem | null {
    for (const item of navigation) {
      if (item.id === id) {
        return item;
      }

      if (item.children) {
        const childItem = this.getItem(id, item.children);

        if (childItem) {
          return childItem;
        }
      }
    }

    return null;
  }

  /**
   * Utility function that returns the item's parent
   * with the given id from given navigation
   *
   * @param id
   * @param navigation
   * @param parent
   */
  getItemParent(
    id: string,
    navigation: NavigationItem[],
    parent: NavigationItem[] | NavigationItem,
  ): NavigationItem[] | NavigationItem | null {
    for (const item of navigation) {
      if (item.id === id) {
        return parent;
      }

      if (item.children) {
        const childItem = this.getItemParent(id, item.children, item);

        if (childItem) {
          return childItem;
        }
      }
    }

    return null;
  }

  //SubRoleEnum


getNavigationByRole(roleId: number, subRoleId?: number): NavigationItem[] {
  let navigation: NavigationItem[] = [];

  switch (roleId) {
    case RoleEnum.SUPERADMIN:
      navigation = menuSuperadmin;
      break;

    case RoleEnum.ADMIN:
      navigation = menuAdmin;
      break;

    case RoleEnum.JEFE:
      navigation = menuJefe;
      break;

    case RoleEnum.SUPERVISOR:
      navigation = menuSupervisor;
      break;

    case RoleEnum.GUARDIA:
      navigation = menuGuardia;
      break;

    default:
      navigation = [];
      break;
  }

    // 2️⃣ Sobrescribir por SUBROL
    // if (subRoleId) {
    //   switch (subRoleId) {
    //     case SubRoleEnum.JEFE:
    //       navigation = menuJefe;
    //       break;

    //     case SubRoleEnum.JAIME:
    //       navigation = menuJaime;
    //       break;

    //     case SubRoleEnum.SABU:
    //       navigation = menuSabu;
    //       break;

    //     case SubRoleEnum.JACOBO:
    //       navigation = menuJacobo;
    //       break;

    //     case SubRoleEnum.ADMIN:
    //       navigation = menuSuAdmin_Admin;
    //       break;

    //     case SubRoleEnum.VENTAS:
    //       navigation = menuVentas;
    //       break;

    //     case SubRoleEnum.GERENTE:
    //       navigation = menuColaborador_Gerente;
    //       break;

    //     case SubRoleEnum.DIRECCION:
    //       navigation = menuSuAdmin_Direccion;
    //       break;

    //     case SubRoleEnum.CONTRALORIA:
    //       navigation = menuColaborador_Contraloria;
    //       break;

    //     case SubRoleEnum.COORDINADOR:
    //       navigation = menuColaborador_Coordinador;
    //       break;

    //     case SubRoleEnum.COMPRAS:
    //       navigation = menuCompras;
    //       break;

    //     case SubRoleEnum.ALMACEN:
    //       navigation = menuAlmacen;
    //       break;

    //     // futuros subroles aquí
    //   }
    // }

    // 3️⃣ Seguridad
    if (!Array.isArray(navigation)) {
      console.error('Navigation inválida', { roleId, subRoleId });
      return [];
    }

    return [...navigation];
  }


}
