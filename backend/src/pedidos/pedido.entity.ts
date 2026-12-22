import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Usuario } from '../usuarios/usuario.entity.js';
import type { PedidoItem } from './pedido-item.entity.js';

export type PedidoEstado = 'pendiente' | 'completado' | 'cancelado';

@Entity({ name: 'pedidos' })
export class Pedido {
  @PrimaryGeneratedColumn({ unsigned: true })
  id: number;

  @Column({ name: 'usuario_id', type: 'int', unsigned: true })
  usuarioId: number;

  @Column({ type: 'decimal', precision: 10, scale: 2, default: '0.00' })
  total: string;

  @Column({
    type: 'enum',
    enum: ['pendiente', 'completado', 'cancelado'],
    default: 'pendiente',
  })
  estado: PedidoEstado;

  @CreateDateColumn({ name: 'creado_en', type: 'timestamp' })
  creadoEn: Date;

  @ManyToOne(() => Usuario, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'usuario_id' })
  usuario: Usuario;

  @OneToMany('PedidoItem', 'pedido')
  items: PedidoItem[];
}
