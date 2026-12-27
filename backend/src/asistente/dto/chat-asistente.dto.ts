import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsNotEmpty,
  IsString,
  MaxLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

const trimString = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class MensajeHistorialDto {
  @ApiProperty({ enum: ['usuario', 'asistente'], example: 'usuario' })
  @IsIn(['usuario', 'asistente'])
  rol: 'usuario' | 'asistente';

  @ApiProperty({ example: 'Hola, busco un teclado compacto' })
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  texto: string;
}

export class ChatAsistenteDto {
  @ApiProperty({
    example: '¿Qué accesorios me recomiendas para mi escritorio?',
    maxLength: 800,
  })
  @Transform(trimString)
  @IsString()
  @IsNotEmpty({ message: 'Escribe un mensaje antes de enviarlo' })
  @MaxLength(800, { message: 'El mensaje no puede superar los 800 caracteres' })
  mensaje: string;

  @ApiPropertyOptional({ type: [MensajeHistorialDto], maxItems: 8 })
  @ValidateIf((_, value) => value !== undefined)
  @IsArray()
  @ArrayMaxSize(8)
  @ValidateNested({ each: true })
  @Type(() => MensajeHistorialDto)
  historial?: MensajeHistorialDto[];
}
