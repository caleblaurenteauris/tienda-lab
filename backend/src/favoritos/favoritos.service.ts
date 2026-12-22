import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, type Repository } from 'typeorm';
import { ProductosService } from '../productos/productos.service.js';
import { Favorito } from './favorito.entity.js';

@Injectable()
export class FavoritosService {
  constructor(
    @InjectRepository(Favorito)
    private readonly favoritosRepo: Repository<Favorito>,
    private readonly productosService: ProductosService,
  ) {}

  listarPorUsuario(usuarioId: number): Promise<Favorito[]> {
    return this.favoritosRepo.find({
      where: { usuarioId },
      relations: { producto: true },
      order: { creadoEn: 'DESC' },
    });
  }

  async agregar(usuarioId: number, productoId: number): Promise<Favorito> {
    // Verifica que el producto exista (404 si no)
    await this.productosService.findOne(productoId);

    const nuevo = this.favoritosRepo.create({ usuarioId, productoId });
    try {
      const guardado = await this.favoritosRepo.save(nuevo);
      const completo = await this.favoritosRepo.findOne({
        where: { id: guardado.id },
        relations: { producto: true },
      });
      return completo ?? guardado;
    } catch (error) {
      if (
        error instanceof QueryFailedError &&
        (error.driverError as { code?: string } | undefined)?.code ===
          'ER_DUP_ENTRY'
      ) {
        throw new ConflictException('Ese producto ya está en tus favoritos');
      }
      throw error;
    }
  }

  async quitar(
    usuarioId: number,
    productoId: number,
  ): Promise<{ eliminado: boolean; productoId: number }> {
    const result = await this.favoritosRepo.delete({ usuarioId, productoId });
    if (!result.affected) {
      throw new NotFoundException('Ese producto no estaba en tus favoritos');
    }
    return { eliminado: true, productoId };
  }
}
