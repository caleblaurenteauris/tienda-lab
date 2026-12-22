-- Agrega 6 productos extra sin duplicar si ya existen (seguro ejecutar más de una vez)
USE tienda_lab;

INSERT INTO productos (nombre, descripcion, precio, stock, imagen_url)
SELECT * FROM (
  SELECT 'Monitor 27" IPS' AS nombre,
         'Panel QHD sin bordes con colores fieles y base minimalista de aluminio cepillado.' AS descripcion,
         749.00 AS precio, 6 AS stock, '/images/monitor-27-ips.jpg' AS imagen_url
  UNION ALL
  SELECT 'Audífonos Over-Ear',
         'Cancelación activa de ruido, almohadillas suaves y hasta 40 h de batería inalámbrica.',
         260.00, 9, '/images/audifonos-estudio.jpg'
  UNION ALL
  SELECT 'Webcam 4K Pro',
         'Lente de cristal con enfoque automático y micrófono dual para videollamadas nítidas.',
         215.00, 11, '/images/webcam-4k.jpg'
  UNION ALL
  SELECT 'Lámpara de Escritorio LED',
         'Brazo minimalista negro mate con luz cálida regulable que reduce la fatiga visual.',
         135.00, 14, '/images/lampara-led.jpg'
  UNION ALL
  SELECT 'Hub USB-C 7 en 1',
         'Adaptador de aluminio con HDMI 4K, puertos USB-A, USB-C PD y lector SD/microSD.',
         110.00, 18, '/images/hub-usbc.jpg'
  UNION ALL
  SELECT 'Desk Mat de Fieltro',
         'Alfombrilla XL en lana color grafito con bordes cosidos para teclado y mouse.',
         78.00, 16, '/images/desk-mat.jpg'
) AS nuevos
WHERE NOT EXISTS (
  SELECT 1 FROM productos p WHERE p.nombre = nuevos.nombre
);
