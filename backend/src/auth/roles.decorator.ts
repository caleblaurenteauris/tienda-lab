import { SetMetadata } from '@nestjs/common';
import type { UsuarioRol } from '../usuarios/usuario.entity.js';

export const ROLES_KEY = 'roles';

export const Roles = (...roles: UsuarioRol[]) => SetMetadata(ROLES_KEY, roles);
