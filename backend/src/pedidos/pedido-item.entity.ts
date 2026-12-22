import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Producto } from '../productos/producto.entity.js';
import type { Pedido } from './pedido.entity.js';

@Entity({ name: 'pedido_items' })
export class PedidoItem {
  @PrimaryGeneratedColumn({ unsigned: true })
  id: number;

  @Column({ name: 'pedido_id', type: 'int', unsigned: true })
  pedidoId: number;

  @Column({ name: 'producto_id', type: 'int', unsigned: true })
  productoId: number;

  @Column({ type: 'int', unsigned: true, default: 1 })
  cantidad: number;

  @Column({ name: 'precio_unitario', type: 'decimal', precision: 10, scale: 2 })
  precioUnitario: string;

  @ManyToOne('Pedido', 'items', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'pedido_id' })
  pedido: Pedido;

  @ManyToOne(() => Producto, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'producto_id' })
  producto: Producto;
}
