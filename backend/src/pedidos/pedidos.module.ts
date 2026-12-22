import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module.js';
import { PedidoItem } from './pedido-item.entity.js';
import { Pedido } from './pedido.entity.js';
import { PedidosController } from './pedidos.controller.js';
import { PedidosService } from './pedidos.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([Pedido, PedidoItem]), AuthModule],
  controllers: [PedidosController],
  providers: [PedidosService],
})
export class PedidosModule {}
