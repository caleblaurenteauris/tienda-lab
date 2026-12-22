-- ==========================================================
-- Base de datos de aprendizaje: Angular + NestJS + MySQL
-- Compatible con MySQL 8+ y MariaDB 10.4+ (XAMPP)
-- Las tablas salen directamente de docs/02-MOCKUPS.html
-- ==========================================================

CREATE DATABASE IF NOT EXISTS tienda_lab
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE tienda_lab;

-- 1) Usuarios (Pantalla 1: Login / Registro)
CREATE TABLE IF NOT EXISTS usuarios (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nombre        VARCHAR(100) NOT NULL,
  email         VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  rol           ENUM('cliente', 'admin') NOT NULL DEFAULT 'cliente',
  creado_en     TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2) Productos (Pantalla 2: Catálogo)
CREATE TABLE IF NOT EXISTS productos (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nombre      VARCHAR(150) NOT NULL,
  descripcion VARCHAR(500) NULL,
  precio      DECIMAL(10, 2) NOT NULL,
  stock       INT UNSIGNED NOT NULL DEFAULT 0,
  imagen_url  VARCHAR(255) NULL,
  creado_en   TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 3) Favoritos (Pantalla 3: botón ★ de los mockups)
CREATE TABLE IF NOT EXISTS favoritos (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  usuario_id  INT UNSIGNED NOT NULL,
  producto_id INT UNSIGNED NOT NULL,
  creado_en   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_favorito_usuario_producto (usuario_id, producto_id),
  CONSTRAINT fk_fav_usuario  FOREIGN KEY (usuario_id)  REFERENCES usuarios(id)  ON DELETE CASCADE,
  CONSTRAINT fk_fav_producto FOREIGN KEY (producto_id) REFERENCES productos(id) ON DELETE CASCADE
);

-- 4) Pedidos (Pantalla 4: Mis Pedidos)
CREATE TABLE IF NOT EXISTS pedidos (
  id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  usuario_id INT UNSIGNED NOT NULL,
  total      DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  estado     ENUM('pendiente', 'completado', 'cancelado') NOT NULL DEFAULT 'pendiente',
  creado_en  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_pedido_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE
);

-- 5) Detalle de cada pedido (qué productos lleva)
CREATE TABLE IF NOT EXISTS pedido_items (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  pedido_id       INT UNSIGNED NOT NULL,
  producto_id     INT UNSIGNED NOT NULL,
  cantidad        INT UNSIGNED NOT NULL DEFAULT 1,
  precio_unitario DECIMAL(10, 2) NOT NULL,
  CONSTRAINT fk_item_pedido   FOREIGN KEY (pedido_id)   REFERENCES pedidos(id)   ON DELETE CASCADE,
  CONSTRAINT fk_item_producto FOREIGN KEY (producto_id) REFERENCES productos(id) ON DELETE RESTRICT
);

-- Datos de prueba iniciales (solo productos; los usuarios se crearán desde /auth/register con bcrypt)
INSERT INTO productos (nombre, descripcion, precio, stock, imagen_url) VALUES
  ('Teclado Mecánico', 'Switches táctiles, ideal para programar con respuesta precisa y formato compacto.', 180.00, 12, '/images/teclado-mecanico.jpg'),
  ('Mouse Inalámbrico', 'Diseño ergonómico con sensor óptico de alta precisión y batería de larga duración.', 95.00, 20, '/images/mouse-inalambrico.jpg'),
  ('Soporte para Laptop', 'Aluminio anodizado regulable que eleva tu pantalla y mejora tu postura diaria.', 65.00, 15, '/images/soporte-laptop.jpg'),
  ('Monitor 27" IPS', 'Panel QHD sin bordes con colores fieles y base minimalista de aluminio cepillado.', 749.00, 6, '/images/monitor-27-ips.jpg'),
  ('Audífonos Over-Ear', 'Cancelación activa de ruido, almohadillas suaves y hasta 40 h de batería inalámbrica.', 260.00, 9, '/images/audifonos-estudio.jpg'),
  ('Webcam 4K Pro', 'Lente de cristal con enfoque automático y micrófono dual para videollamadas nítidas.', 215.00, 11, '/images/webcam-4k.jpg'),
  ('Lámpara de Escritorio LED', 'Brazo minimalista negro mate con luz cálida regulable que reduce la fatiga visual.', 135.00, 14, '/images/lampara-led.jpg'),
  ('Hub USB-C 7 en 1', 'Adaptador de aluminio con HDMI 4K, puertos USB-A, USB-C PD y lector SD/microSD.', 110.00, 18, '/images/hub-usbc.jpg'),
  ('Desk Mat de Fieltro', 'Alfombrilla XL en lana color grafito con bordes cosidos para teclado y mouse.', 78.00, 16, '/images/desk-mat.jpg');
