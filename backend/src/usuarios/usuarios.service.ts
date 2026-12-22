import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import { Usuario } from './usuario.entity.js';

@Injectable()
export class UsuariosService {
  constructor(
    @InjectRepository(Usuario)
    private readonly usuariosRepo: Repository<Usuario>,
  ) {}

  findById(id: number): Promise<Usuario | null> {
    return this.usuariosRepo.findOneBy({ id });
  }

  findByEmailWithPassword(email: string): Promise<Usuario | null> {
    return this.usuariosRepo
      .createQueryBuilder('u')
      .addSelect('u.passwordHash')
      .where('u.email = :email', { email })
      .getOne();
  }

  create(data: {
    nombre: string;
    email: string;
    passwordHash: string;
  }): Promise<Usuario> {
    const nuevo = this.usuariosRepo.create({
      nombre: data.nombre,
      email: data.email,
      passwordHash: data.passwordHash,
      rol: 'cliente',
    });
    return this.usuariosRepo.save(nuevo);
  }
}
