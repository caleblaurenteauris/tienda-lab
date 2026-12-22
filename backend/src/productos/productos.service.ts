import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import { CreateProductoDto } from './dto/create-producto.dto.js';
import { UpdateProductoDto } from './dto/update-producto.dto.js';
import { Producto } from './producto.entity.js';

@Injectable()
export class ProductosService {
  constructor(
    @InjectRepository(Producto)
    private readonly productosRepo: Repository<Producto>,
  ) {}

  findAll(): Promise<Producto[]> {
    return this.productosRepo.find({ order: { id: 'ASC' } });
  }

  async findOne(id: number): Promise<Producto> {
    const producto = await this.productosRepo.findOneBy({ id });
    if (!producto) {
      throw new NotFoundException(`Producto #${id} no encontrado`);
    }
    return producto;
  }

  create(dto: CreateProductoDto): Promise<Producto> {
    const nuevo = this.productosRepo.create({
      nombre: dto.nombre,
      descripcion: dto.descripcion ?? null,
      precio: dto.precio.toFixed(2),
      stock: dto.stock ?? 0,
      imagenUrl: dto.imagenUrl ?? null,
    });
    return this.productosRepo.save(nuevo);
  }

  async update(id: number, dto: UpdateProductoDto): Promise<Producto> {
    const cambios: Partial<Producto> = {};
    if (dto.nombre !== undefined) cambios.nombre = dto.nombre;
    if (dto.descripcion !== undefined) cambios.descripcion = dto.descripcion;
    if (dto.precio !== undefined) cambios.precio = dto.precio.toFixed(2);
    if (dto.stock !== undefined) cambios.stock = dto.stock;
    if (dto.imagenUrl !== undefined) cambios.imagenUrl = dto.imagenUrl;

    if (Object.keys(cambios).length > 0) {
      const result = await this.productosRepo.update({ id }, cambios);
      if (!result.affected) {
        throw new NotFoundException(`Producto #${id} no encontrado`);
      }
    }

    return this.findOne(id);
  }

  async remove(id: number): Promise<{ eliminado: boolean; id: number }> {
    const result = await this.productosRepo.delete({ id });
    if (!result.affected) {
      throw new NotFoundException(`Producto #${id} no encontrado`);
    }
    return { eliminado: true, id };
  }
}
