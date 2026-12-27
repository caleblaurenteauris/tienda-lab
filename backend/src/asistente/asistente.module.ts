import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module.js';
import { Favorito } from '../favoritos/favorito.entity.js';
import { Pedido } from '../pedidos/pedido.entity.js';
import { Producto } from '../productos/producto.entity.js';
import { AsistenteController } from './asistente.controller.js';
import { AsistenteService } from './asistente.service.js';

@Module({
  imports: [
    AuthModule,
    TypeOrmModule.forFeature([Producto, Favorito, Pedido]),
  ],
  controllers: [AsistenteController],
  providers: [AsistenteService],
})
export class AsistenteModule {}
