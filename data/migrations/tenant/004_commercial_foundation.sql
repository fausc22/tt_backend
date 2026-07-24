-- Commercial foundation: public experience, customer identity, checkout and retention.

ALTER TABLE tenant_meta
  ADD COLUMN descripcion_publica TEXT NULL AFTER texto_bienvenida;

ALTER TABLE tenant_estilos
  ADD COLUMN color_secundario VARCHAR(7) NULL DEFAULT '#27272a' AFTER color_primario;

ALTER TABLE servicios
  ADD COLUMN foto_path VARCHAR(500) NULL AFTER descripcion,
  ADD COLUMN disponible_online TINYINT(1) NOT NULL DEFAULT 1 AFTER precio,
  ADD COLUMN destacado TINYINT(1) NOT NULL DEFAULT 0 AFTER disponible_online,
  ADD COLUMN buffer_antes_minutos INT UNSIGNED NOT NULL DEFAULT 0 AFTER destacado,
  ADD COLUMN buffer_despues_minutos INT UNSIGNED NOT NULL DEFAULT 0 AFTER buffer_antes_minutos;

ALTER TABLE productos
  ADD COLUMN descripcion TEXT NULL AFTER nombre,
  ADD COLUMN foto_path VARCHAR(500) NULL AFTER descripcion,
  ADD COLUMN categoria VARCHAR(120) NULL AFTER foto_path,
  ADD COLUMN sku VARCHAR(100) NULL AFTER categoria,
  ADD COLUMN costo DECIMAL(10,2) NULL AFTER precio,
  ADD COLUMN stock_minimo INT UNSIGNED NOT NULL DEFAULT 0 AFTER stock_actual,
  ADD COLUMN disponible_online TINYINT(1) NOT NULL DEFAULT 1 AFTER stock_minimo,
  ADD UNIQUE KEY uq_productos_sku (sku);

ALTER TABLE profesionales
  ADD COLUMN bio TEXT NULL AFTER especialidad,
  ADD COLUMN color_agenda VARCHAR(7) NULL AFTER foto_path,
  ADD COLUMN visible_online TINYINT(1) NOT NULL DEFAULT 1 AFTER color_agenda;

ALTER TABLE turno_servicios
  ADD COLUMN nombre_snapshot VARCHAR(255) NULL AFTER servicio_id,
  ADD COLUMN duracion_snapshot INT UNSIGNED NULL AFTER nombre_snapshot;

UPDATE turno_servicios ts
JOIN servicios s ON s.id = ts.servicio_id
SET ts.nombre_snapshot = s.nombre, ts.duracion_snapshot = s.duracion_minutos
WHERE ts.nombre_snapshot IS NULL;

ALTER TABLE turno_productos
  ADD COLUMN nombre_snapshot VARCHAR(255) NULL AFTER producto_id;

UPDATE turno_productos tp
JOIN productos p ON p.id = tp.producto_id
SET tp.nombre_snapshot = p.nombre
WHERE tp.nombre_snapshot IS NULL;

ALTER TABLE turno_servicios DROP FOREIGN KEY fk_ts_servicio;
ALTER TABLE turno_servicios
  ADD CONSTRAINT fk_ts_servicio FOREIGN KEY (servicio_id) REFERENCES servicios(id) ON DELETE RESTRICT;
ALTER TABLE turno_productos DROP FOREIGN KEY fk_tp_producto;
ALTER TABLE turno_productos
  ADD CONSTRAINT fk_tp_producto FOREIGN KEY (producto_id) REFERENCES productos(id) ON DELETE RESTRICT;

CREATE TABLE ubicaciones (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  nombre VARCHAR(150) NOT NULL,
  direccion VARCHAR(500) NOT NULL,
  lat DECIMAL(10,7) NULL,
  lng DECIMAL(10,7) NULL,
  telefono VARCHAR(50) NULL,
  horarios_texto VARCHAR(500) NULL,
  es_principal TINYINT(1) NOT NULL DEFAULT 0,
  activa TINYINT(1) NOT NULL DEFAULT 1,
  orden INT NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  KEY idx_ubicaciones_activas (activa, orden)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE landing_secciones (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  clave VARCHAR(100) NOT NULL,
  tipo ENUM('HERO','SERVICIOS','PRODUCTOS','PROFESIONALES','NOSOTROS','GALERIA','RESENAS','UBICACIONES','CTA_RESERVA') NOT NULL,
  titulo VARCHAR(255) NULL,
  variante VARCHAR(50) NOT NULL DEFAULT 'default',
  contenido_json JSON NOT NULL,
  activa TINYINT(1) NOT NULL DEFAULT 1,
  orden INT NOT NULL DEFAULT 0,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_landing_clave (clave),
  KEY idx_landing_activas (activa, orden)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE cliente_cuentas (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  cliente_id INT UNSIGNED NOT NULL,
  email VARCHAR(255) NOT NULL,
  password_hash VARCHAR(255) NULL,
  google_sub VARCHAR(255) NULL,
  email_verificado TINYINT(1) NOT NULL DEFAULT 0,
  activo TINYINT(1) NOT NULL DEFAULT 1,
  ultimo_login_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_cliente_cuentas_cliente (cliente_id),
  UNIQUE KEY uq_cliente_cuentas_email (email),
  UNIQUE KEY uq_cliente_cuentas_google (google_sub),
  CONSTRAINT fk_cliente_cuenta_cliente FOREIGN KEY (cliente_id) REFERENCES clientes(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE cliente_cuenta_tokens (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  cuenta_id INT UNSIGNED NOT NULL,
  tipo ENUM('VERIFICAR_EMAIL','RECUPERAR_PASSWORD') NOT NULL,
  token_hash CHAR(64) NOT NULL,
  vence_at DATETIME NOT NULL,
  usado_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_cliente_token_hash (token_hash),
  KEY idx_cliente_tokens_cuenta (cuenta_id, tipo, vence_at),
  CONSTRAINT fk_cliente_token_cuenta FOREIGN KEY (cuenta_id) REFERENCES cliente_cuentas(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE resenas (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  cliente_id INT UNSIGNED NOT NULL,
  turno_id INT UNSIGNED NOT NULL,
  profesional_id INT UNSIGNED NULL,
  puntuacion TINYINT UNSIGNED NOT NULL,
  comentario TEXT NULL,
  estado ENUM('PENDIENTE','PUBLICADA','RECHAZADA') NOT NULL DEFAULT 'PENDIENTE',
  respuesta_local TEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_resena_turno (turno_id),
  KEY idx_resenas_publicas (estado, created_at),
  CONSTRAINT fk_resena_cliente FOREIGN KEY (cliente_id) REFERENCES clientes(id) ON DELETE CASCADE,
  CONSTRAINT fk_resena_turno FOREIGN KEY (turno_id) REFERENCES turnos(id) ON DELETE CASCADE,
  CONSTRAINT fk_resena_profesional FOREIGN KEY (profesional_id) REFERENCES profesionales(id) ON DELETE SET NULL,
  CONSTRAINT chk_resena_puntuacion CHECK (puntuacion BETWEEN 1 AND 5)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE ventas (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  turno_id INT UNSIGNED NULL,
  cliente_id INT UNSIGNED NULL,
  profesional_id INT UNSIGNED NULL,
  subtotal DECIMAL(10,2) NOT NULL,
  descuento DECIMAL(10,2) NOT NULL DEFAULT 0,
  propina DECIMAL(10,2) NOT NULL DEFAULT 0,
  total DECIMAL(10,2) NOT NULL,
  estado ENUM('ABIERTA','COBRADA','ANULADA','DEVUELTA') NOT NULL DEFAULT 'ABIERTA',
  notas VARCHAR(500) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_venta_turno (turno_id),
  KEY idx_ventas_fecha (created_at),
  CONSTRAINT fk_venta_turno FOREIGN KEY (turno_id) REFERENCES turnos(id) ON DELETE SET NULL,
  CONSTRAINT fk_venta_cliente FOREIGN KEY (cliente_id) REFERENCES clientes(id) ON DELETE SET NULL,
  CONSTRAINT fk_venta_profesional FOREIGN KEY (profesional_id) REFERENCES profesionales(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE venta_items (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  venta_id BIGINT UNSIGNED NOT NULL,
  tipo ENUM('SERVICIO','PRODUCTO','DESCUENTO','OTRO') NOT NULL,
  referencia_id INT UNSIGNED NULL,
  descripcion VARCHAR(255) NOT NULL,
  cantidad DECIMAL(10,2) NOT NULL DEFAULT 1,
  precio_unitario DECIMAL(10,2) NOT NULL,
  total DECIMAL(10,2) NOT NULL,
  PRIMARY KEY (id),
  KEY idx_venta_items_venta (venta_id),
  CONSTRAINT fk_venta_item_venta FOREIGN KEY (venta_id) REFERENCES ventas(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE pagos
  MODIFY proveedor ENUM('MERCADO_PAGO','MANUAL') NOT NULL DEFAULT 'MANUAL',
  ADD COLUMN venta_id BIGINT UNSIGNED NULL AFTER turno_id,
  ADD COLUMN medio ENUM('EFECTIVO','MERCADO_PAGO','TRANSFERENCIA','DEBITO','CREDITO','CREDITO_MEMBRESIA','OTRO') NOT NULL DEFAULT 'MERCADO_PAGO' AFTER monto,
  ADD COLUMN origen ENUM('ONLINE','LOCAL') NOT NULL DEFAULT 'ONLINE' AFTER medio,
  ADD COLUMN notas VARCHAR(500) NULL AFTER referencia_externa,
  ADD KEY idx_pagos_venta (venta_id),
  ADD CONSTRAINT fk_pago_venta FOREIGN KEY (venta_id) REFERENCES ventas(id) ON DELETE SET NULL;

CREATE TABLE programas_fidelidad (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  nombre VARCHAR(150) NOT NULL,
  tipo ENUM('VISITAS','PUNTOS') NOT NULL,
  configuracion_json JSON NOT NULL,
  activo TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE movimientos_beneficios (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  cliente_id INT UNSIGNED NOT NULL,
  programa_id INT UNSIGNED NULL,
  turno_id INT UNSIGNED NULL,
  servicio_id INT UNSIGNED NULL,
  tipo ENUM('PUNTOS','VISITA','CREDITO_SERVICIO','SALDO') NOT NULL,
  cantidad DECIMAL(12,2) NOT NULL,
  concepto VARCHAR(255) NOT NULL,
  idempotency_key VARCHAR(150) NULL,
  vence_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_beneficio_cliente (cliente_id, tipo, created_at),
  UNIQUE KEY uq_beneficio_idempotency (idempotency_key),
  CONSTRAINT fk_beneficio_cliente FOREIGN KEY (cliente_id) REFERENCES clientes(id) ON DELETE CASCADE,
  CONSTRAINT fk_beneficio_programa FOREIGN KEY (programa_id) REFERENCES programas_fidelidad(id) ON DELETE SET NULL,
  CONSTRAINT fk_beneficio_turno FOREIGN KEY (turno_id) REFERENCES turnos(id) ON DELETE SET NULL,
  CONSTRAINT fk_beneficio_servicio FOREIGN KEY (servicio_id) REFERENCES servicios(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE planes_membresia (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  nombre VARCHAR(150) NOT NULL,
  descripcion TEXT NULL,
  precio DECIMAL(10,2) NOT NULL,
  frecuencia ENUM('MENSUAL','ANUAL','UNICA') NOT NULL DEFAULT 'MENSUAL',
  duracion_creditos_dias INT UNSIGNED NULL,
  permite_acumular TINYINT(1) NOT NULL DEFAULT 0,
  activo TINYINT(1) NOT NULL DEFAULT 1,
  mp_plan_id VARCHAR(255) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE plan_membresia_servicios (
  plan_id INT UNSIGNED NOT NULL,
  servicio_id INT UNSIGNED NOT NULL,
  cantidad INT UNSIGNED NOT NULL,
  PRIMARY KEY (plan_id, servicio_id),
  CONSTRAINT fk_plan_servicio_plan FOREIGN KEY (plan_id) REFERENCES planes_membresia(id) ON DELETE CASCADE,
  CONSTRAINT fk_plan_servicio_servicio FOREIGN KEY (servicio_id) REFERENCES servicios(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE suscripciones_cliente (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  cliente_id INT UNSIGNED NOT NULL,
  plan_id INT UNSIGNED NOT NULL,
  estado ENUM('PENDIENTE','ACTIVA','PAUSADA','VENCIDA','CANCELADA') NOT NULL DEFAULT 'PENDIENTE',
  mp_preapproval_id VARCHAR(255) NULL,
  periodo_desde DATETIME NULL,
  periodo_hasta DATETIME NULL,
  proximo_cobro_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_suscripcion_mp (mp_preapproval_id),
  KEY idx_suscripcion_cliente (cliente_id, estado),
  CONSTRAINT fk_suscripcion_cliente FOREIGN KEY (cliente_id) REFERENCES clientes(id) ON DELETE CASCADE,
  CONSTRAINT fk_suscripcion_plan FOREIGN KEY (plan_id) REFERENCES planes_membresia(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO landing_secciones (clave, tipo, titulo, variante, contenido_json, activa, orden) VALUES
  ('hero', 'HERO', NULL, 'image', JSON_OBJECT(), 1, 10),
  ('servicios', 'SERVICIOS', 'Servicios', 'carousel', JSON_OBJECT('limit', 8), 1, 20),
  ('profesionales', 'PROFESIONALES', 'Nuestro equipo', 'carousel', JSON_OBJECT(), 1, 30),
  ('ubicaciones', 'UBICACIONES', 'Dónde estamos', 'map', JSON_OBJECT(), 1, 80),
  ('cta-final', 'CTA_RESERVA', 'Reservá tu turno', 'banner', JSON_OBJECT(), 1, 100);
