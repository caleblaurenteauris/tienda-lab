import {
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
import { FavoritosService } from './favoritos.service.js';

@ApiTags('Favoritos')
@ApiBearerAuth()
@Controller('favoritos')
@UseGuards(JwtAuthGuard)
export class FavoritosController {
  constructor(private readonly favoritosService: FavoritosService) {}

  @Get()
  @ApiOperation({ summary: 'Listar favoritos del usuario autenticado' })
  listar(@CurrentUser() user: Usuario) {
    return this.favoritosService.listarPorUsuario(user.id);
  }

  @Post(':productoId')
  @ApiOperation({ summary: 'Añadir un producto a favoritos' })
  agregar(
    @CurrentUser() user: Usuario,
    @Param('productoId', ParseIntPipe) productoId: number,
  ) {
    return this.favoritosService.agregar(user.id, productoId);
  }

  @Delete(':productoId')
  @ApiOperation({ summary: 'Quitar un producto de favoritos' })
  quitar(
    @CurrentUser() user: Usuario,
    @Param('productoId', ParseIntPipe) productoId: number,
  ) {
    return this.favoritosService.quitar(user.id, productoId);
  }
}
