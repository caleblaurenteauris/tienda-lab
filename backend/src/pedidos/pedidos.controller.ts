import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import type { Usuario } from '../usuarios/usuario.entity.js';
import { CreatePedidoDto } from './dto/create-pedido.dto.js';
import { PedidosService } from './pedidos.service.js';

@ApiTags('Pedidos')
@ApiBearerAuth()
@Controller('pedidos')
@UseGuards(JwtAuthGuard)
export class PedidosController {
  constructor(private readonly pedidosService: PedidosService) {}

  @Get()
  @ApiOperation({ summary: 'Listar pedidos del usuario autenticado' })
  listar(@CurrentUser() user: Usuario) {
    return this.pedidosService.listarPorUsuario(user.id);
  }

  @Post()
  @ApiOperation({ summary: 'Crear pedido (descuenta stock en transacción SQL)' })
  crear(@CurrentUser() user: Usuario, @Body() dto: CreatePedidoDto) {
    return this.pedidosService.crear(user.id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Cancelar pedido pendiente y devolver stock' })
  eliminar(
    @CurrentUser() user: Usuario,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.pedidosService.eliminar(user.id, id);
  }
}
