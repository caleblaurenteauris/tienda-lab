import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import type { Usuario } from '../usuarios/usuario.entity.js';
import { AsistenteService } from './asistente.service.js';
import { ChatAsistenteDto } from './dto/chat-asistente.dto.js';

@ApiTags('Asistente')
@ApiBearerAuth()
@Controller('asistente')
@UseGuards(JwtAuthGuard)
export class AsistenteController {
  constructor(private readonly asistenteService: AsistenteService) {}

  @Get('estado')
  @ApiOperation({ summary: 'Consultar disponibilidad del asistente' })
  estado() {
    return this.asistenteService.estaDisponible();
  }

  @Post('mensaje')
  @HttpCode(200)
  @ApiOperation({
    summary:
      'Enviar una consulta al asistente con contexto real de catálogo, favoritos y pedidos',
  })
  enviarMensaje(@CurrentUser() user: Usuario, @Body() dto: ChatAsistenteDto) {
    return this.asistenteService.responder(user, dto);
  }
}
