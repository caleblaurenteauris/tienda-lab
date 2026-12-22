import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import type { DataSource, Repository } from 'typeorm';
import { Producto } from '../productos/producto.entity.js';
import { CreatePedidoDto } from './dto/create-pedido.dto.js';
import { PedidoItem } from './pedido-item.entity.js';
import { Pedido } from './pedido.entity.js';

@Injectable()
export class PedidosService {
  constructor(
    @InjectRepository(Pedido)
    private readonly pedidosRepo: Repository<Pedido>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
  ) {}

  listarPorUsuario(usuarioId: number): Promise<Pedido[]> {
    return this.pedidosRepo.find({
      where: { usuarioId },
      relations: { items: { producto: true } },
      order: { creadoEn: 'DESC' },
    });
  }

  async crear(usuarioId: number, dto: CreatePedidoDto): Promise<Pedido> {
    // Agrupamos cantidades por producto por si viene repetido en el array
    const cantidadesPorProducto = new Map<number, number>();
    for (const item of dto.items) {
      cantidadesPorProducto.set(
        item.productoId,
        (cantidadesPorProducto.get(item.productoId) ?? 0) + item.cantidad,
      );
    }

    const pedidoId = await this.dataSource.transaction(async (manager) => {
      let totalCents = 0;
      const itemsParaGuardar: Array<{
        productoId: number;
        cantidad: number;
        precioUnitario: string;
      }> = [];

      for (const [productoId, cantidad] of cantidadesPorProducto.entries()) {
        const producto = await manager.findOneBy(Producto, { id: productoId });
        if (!producto) {
          throw new NotFoundException(`Producto #${productoId} no encontrado`);
        }

        // Descuento atómico de stock para evitar sobreventa con peticiones simultáneas
        const stockResult = await manager
          .createQueryBuilder()
          .update(Producto)
          .set({ stock: () => `stock - ${cantidad}` })
          .where('id = :id AND stock >= :cantidad', {
            id: productoId,
            cantidad,
          })
          .execute();

        if (!stockResult.affected) {
          throw new BadRequestException(
            `Stock insuficiente para "${producto.nombre}"`,
          );
        }

        // El precio siempre sale de MySQL, nunca confiamos en el frontend
        const precioCents = Math.round(Number(producto.precio) * 100);
        totalCents += precioCents * cantidad;

        itemsParaGuardar.push({
          productoId,
          cantidad,
          precioUnitario: producto.precio,
        });
      }

      const pedido = manager.create(Pedido, {
        usuarioId,
        total: (totalCents / 100).toFixed(2),
        estado: 'pendiente',
      });
      const pedidoGuardado = await manager.save(Pedido, pedido);

      const items = itemsParaGuardar.map((item) =>
        manager.create(PedidoItem, {
          pedidoId: pedidoGuardado.id,
          productoId: item.productoId,
          cantidad: item.cantidad,
          precioUnitario: item.precioUnitario,
        }),
      );
      await manager.save(PedidoItem, items);

      return pedidoGuardado.id;
    });

    const completo = await this.pedidosRepo.findOne({
      where: { id: pedidoId, usuarioId },
      relations: { items: { producto: true } },
    });
    if (!completo) {
      throw new NotFoundException(`Pedido #${pedidoId} no encontrado`);
    }
    return completo;
  }

  async eliminar(
    usuarioId: number,
    pedidoId: number,
  ): Promise<{ eliminado: boolean; id: number }> {
    await this.dataSource.transaction(async (manager) => {
      const pedido = await manager.findOne(Pedido, {
        where: { id: pedidoId, usuarioId },
        relations: { items: true },
      });

      if (!pedido) {
        throw new NotFoundException(`Pedido #${pedidoId} no encontrado`);
      }

      if (pedido.estado !== 'pendiente') {
        throw new BadRequestException(
          'Solo se pueden cancelar pedidos pendientes',
        );
      }

      // Devolvemos el stock de cada producto antes de eliminar el pedido
      for (const item of pedido.items) {
        await manager
          .createQueryBuilder()
          .update(Producto)
          .set({ stock: () => `stock + ${item.cantidad}` })
          .where('id = :id', { id: item.productoId })
          .execute();
      }

      await manager.delete(Pedido, { id: pedidoId, usuarioId });
    });

    return { eliminado: true, id: pedidoId };
  }
}
