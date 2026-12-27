import {
  limpiarBloquesMarkdown,
  normalizarTimeoutMs,
  parsearYValidarRespuesta,
  validarWebhookUrl,
} from './asistente-parser.js';
import type { ValidacionContexto } from './asistente.types.js';

const contextoCliente: ValidacionContexto = {
  rol: 'cliente',
  productos: [
    {
      id: 1,
      nombre: 'Teclado Mecánico',
      descripcion: 'Switches táctiles',
      precio: '180.00',
      stock: 4,
    },
    {
      id: 2,
      nombre: 'Monitor 27" IPS',
      descripcion: 'Panel QHD',
      precio: '749.00',
      stock: 0,
    },
    {
      id: 3,
      nombre: 'Mouse Inalámbrico',
      descripcion: 'Ergonómico',
      precio: '95.00',
      stock: 30,
    },
  ],
  favoritoIds: [3],
};

const contextoAdmin: ValidacionContexto = {
  ...contextoCliente,
  rol: 'admin',
};

describe('asistente-parser', () => {
  describe('validarWebhookUrl', () => {
    it('acepta URL http local en desarrollo', () => {
      expect(
        validarWebhookUrl('http://localhost:5678/webhook/tienda-lab-asistente', {
          isProduction: false,
        }),
      ).toBe('http://localhost:5678/webhook/tienda-lab-asistente');
    });

    it('rechaza URL vacía o sin protocolo permitido', () => {
      expect(validarWebhookUrl('', { isProduction: false })).toBeNull();
      expect(
        validarWebhookUrl('ftp://localhost:5678/webhook', {
          isProduction: false,
        }),
      ).toBeNull();
      expect(
        validarWebhookUrl('javascript:alert(1)', { isProduction: false }),
      ).toBeNull();
      expect(
        validarWebhookUrl('file:///etc/passwd', { isProduction: false }),
      ).toBeNull();
    });

    it('rechaza URLs con credenciales embebidas (userinfo)', () => {
      expect(
        validarWebhookUrl('https://user:pass@example.com/webhook', {
          isProduction: true,
        }),
      ).toBeNull();
    });

    it('exige HTTPS para hosts remotos en producción y permite loopback', () => {
      expect(
        validarWebhookUrl('http://api.externa.com/webhook', {
          isProduction: true,
        }),
      ).toBeNull();
      expect(
        validarWebhookUrl('https://api.externa.com/webhook', {
          isProduction: true,
        }),
      ).toBe('https://api.externa.com/webhook');
      expect(
        validarWebhookUrl('http://127.0.0.1:5678/webhook/asistente', {
          isProduction: true,
        }),
      ).toBe('http://127.0.0.1:5678/webhook/asistente');
    });
  });

  describe('normalizarTimeoutMs', () => {
    it('usa 20000 por defecto y acota valores fuera de rango', () => {
      expect(normalizarTimeoutMs(undefined)).toBe(20000);
      expect(normalizarTimeoutMs('abc')).toBe(20000);
      expect(normalizarTimeoutMs('500')).toBe(2000);
      expect(normalizarTimeoutMs('999999')).toBe(60000);
      expect(normalizarTimeoutMs('15000')).toBe(15000);
    });
  });

  describe('limpiarBloquesMarkdown', () => {
    it('quita fences ```json y ```', () => {
      expect(limpiarBloquesMarkdown('```json\n{"reply":"hola"}\n```')).toBe(
        '{"reply":"hola"}',
      );
      expect(limpiarBloquesMarkdown('```\n{"reply":"ok"}\n```')).toBe(
        '{"reply":"ok"}',
      );
    });
  });

  describe('parsearYValidarRespuesta', () => {
    it('parsea contrato directo y sanitiza acciones contra el catálogo real', () => {
      const result = parsearYValidarRespuesta(
        {
          reply: 'Te recomiendo el teclado mecánico.',
          actions: [
            {
              tipo: 'agregar_carrito',
              productoId: 1,
              cantidad: 10,
              nombre: 'Falso Nombre',
              precio: '1.00',
            },
            {
              tipo: 'agregar_carrito',
              productoId: 2,
              cantidad: 1,
            },
            {
              tipo: 'agregar_carrito',
              productoId: 999,
              cantidad: 1,
            },
            {
              tipo: 'agregar_favorito',
              productoId: 3,
            },
            {
              tipo: 'agregar_favorito',
              productoId: 1,
            },
            {
              tipo: 'quitar_favorito',
              productoId: 3,
            },
            {
              tipo: 'quitar_favorito',
              productoId: 1,
            },
            {
              tipo: 'ir_a_ruta',
              ruta: '/admin-secreto',
              etiqueta: 'Hack',
            },
            {
              tipo: 'ir_a_ruta',
              ruta: '/pedidos',
              etiqueta: 'Ver mis pedidos',
            },
            {
              tipo: 'abrir_carrito',
              etiqueta: 'Abrir carrito',
            },
          ],
          suggestions: ['Ver favoritos', '   ', 'Resume mis pedidos'],
        },
        contextoCliente,
      );

      expect(result.reply).toBe('Te recomiendo el teclado mecánico.');
      expect(result.actions).toEqual([
        {
          tipo: 'agregar_carrito',
          productoId: 1,
          nombre: 'Teclado Mecánico',
          cantidad: 4,
          precio: '180.00',
        },
        {
          tipo: 'agregar_favorito',
          productoId: 1,
          nombre: 'Teclado Mecánico',
        },
        {
          tipo: 'quitar_favorito',
          productoId: 3,
          nombre: 'Mouse Inalámbrico',
        },
        {
          tipo: 'ir_a_ruta',
          ruta: '/pedidos',
          etiqueta: 'Ver mis pedidos',
        },
        {
          tipo: 'abrir_carrito',
          etiqueta: 'Abrir carrito',
        },
      ]);
      expect(result.suggestions).toEqual([
        'Ver favoritos',
        'Resume mis pedidos',
      ]);
    });

    it('soporta respuesta envuelta en { output } de LangChain con markdown fences', () => {
      const result = parsearYValidarRespuesta(
        {
          output:
            '```json\n{"reply":"Aquí tienes tu resumen.","actions":[{"tipo":"ir_a_ruta","ruta":"/favoritos"}],"suggestions":["Ver catálogo"]}\n```',
        },
        contextoCliente,
      );

      expect(result.reply).toBe('Aquí tienes tu resumen.');
      expect(result.actions).toEqual([
        {
          tipo: 'ir_a_ruta',
          ruta: '/favoritos',
          etiqueta: 'Ir a favoritos',
        },
      ]);
      expect(result.suggestions).toEqual(['Ver catálogo']);
    });

    it('cae a texto plano seguro si la salida del modelo no es JSON válido', () => {
      const result = parsearYValidarRespuesta(
        { output: 'Hola, actualmente el teclado tiene 4 unidades en stock.' },
        contextoCliente,
      );

      expect(result.reply).toBe(
        'Hola, actualmente el teclado tiene 4 unidades en stock.',
      );
      expect(result.actions).toEqual([]);
      expect(result.suggestions.length).toBeGreaterThan(0);
    });

    it('bloquea crear_producto_borrador para cliente y lo valida para admin', () => {
      const payload = {
        reply: 'Puedo crear este borrador para tu catálogo.',
        actions: [
          {
            tipo: 'crear_producto_borrador',
            nombre: 'Base Refrigerante',
            descripcion: 'Ventilador silencioso de aluminio',
            precio: 89.956,
            stock: 15,
          },
          {
            tipo: 'crear_producto_borrador',
            nombre: 'Invalido',
            precio: -10,
            stock: 5,
          },
        ],
      };

      const resCliente = parsearYValidarRespuesta(payload, contextoCliente);
      expect(resCliente.actions).toEqual([]);

      const resAdmin = parsearYValidarRespuesta(payload, contextoAdmin);
      expect(resAdmin.actions).toEqual([
        {
          tipo: 'crear_producto_borrador',
          nombre: 'Base Refrigerante',
          descripcion: 'Ventilador silencioso de aluminio',
          precio: 89.96,
          stock: 15,
        },
      ]);
    });

    it('limita cantidad de carrito a máximo 20 aunque haya más stock', () => {
      const result = parsearYValidarRespuesta(
        {
          reply: 'Te añado varios mouse.',
          actions: [{ tipo: 'agregar_carrito', productoId: 3, cantidad: 25 }],
        },
        contextoCliente,
      );

      expect(result.actions).toEqual([
        {
          tipo: 'agregar_carrito',
          productoId: 3,
          nombre: 'Mouse Inalámbrico',
          cantidad: 20,
          precio: '95.00',
        },
      ]);
    });

    it('devuelve reply vacío ante respuesta vacía', () => {
      const result = parsearYValidarRespuesta(
        { output: '   ' },
        contextoCliente,
      );
      expect(result.reply).toBe('');
      expect(result.actions).toEqual([]);
    });

    it('descarta como máximo 5 acciones', () => {
      const result = parsearYValidarRespuesta(
        {
          reply: 'Varias sugerencias.',
          actions: [
            { tipo: 'abrir_carrito' },
            { tipo: 'ir_a_ruta', ruta: '/productos' },
            { tipo: 'ir_a_ruta', ruta: '/favoritos' },
            { tipo: 'ir_a_ruta', ruta: '/pedidos' },
            { tipo: 'agregar_carrito', productoId: 1, cantidad: 1 },
            { tipo: 'agregar_carrito', productoId: 3, cantidad: 1 },
          ],
        },
        contextoCliente,
      );

      expect(result.actions).toHaveLength(5);
    });
  });
});
