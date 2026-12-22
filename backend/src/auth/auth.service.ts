import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import bcrypt from 'bcryptjs';
import { QueryFailedError } from 'typeorm';
import type { Usuario } from '../usuarios/usuario.entity.js';
import { UsuariosService } from '../usuarios/usuarios.service.js';
import { LoginDto } from './dto/login.dto.js';
import { RegisterDto } from './dto/register.dto.js';

// Hash ficticio para evitar filtrar por tiempo si un correo existe o no
const DUMMY_HASH =
  '$2b$10$CwTycUXWue0Thq9StjUM0uJ8uZ7g5g9R0j0vQ8y6r7f9p5z3x1a2b';

@Injectable()
export class AuthService {
  constructor(
    private readonly usuariosService: UsuariosService,
    private readonly jwtService: JwtService,
  ) {}

  private sanitizeUser(user: Usuario) {
    return {
      id: user.id,
      nombre: user.nombre,
      email: user.email,
      rol: user.rol,
      creadoEn: user.creadoEn,
    };
  }

  private async issueAuthResponse(user: Usuario) {
    const accessToken = await this.jwtService.signAsync({
      sub: user.id,
      email: user.email,
    });
    return {
      accessToken,
      usuario: this.sanitizeUser(user),
    };
  }

  async register(dto: RegisterDto) {
    const email = dto.email.trim().toLowerCase();
    const passwordHash = await bcrypt.hash(dto.password, 10);

    try {
      const user = await this.usuariosService.create({
        nombre: dto.nombre.trim(),
        email,
        passwordHash,
      });
      return this.issueAuthResponse(user);
    } catch (error) {
      if (
        error instanceof QueryFailedError &&
        (error.driverError as { code?: string } | undefined)?.code ===
          'ER_DUP_ENTRY'
      ) {
        throw new ConflictException('Ese correo ya está registrado');
      }
      throw error;
    }
  }

  async login(dto: LoginDto) {
    const email = dto.email.trim().toLowerCase();
    const user = await this.usuariosService.findByEmailWithPassword(email);

    const passwordOk = await bcrypt.compare(
      dto.password,
      user?.passwordHash ?? DUMMY_HASH,
    );

    if (!user || !passwordOk) {
      throw new UnauthorizedException('Correo o contraseña incorrectos');
    }

    return this.issueAuthResponse(user);
  }

  me(user: Usuario) {
    return this.sanitizeUser(user);
  }
}
