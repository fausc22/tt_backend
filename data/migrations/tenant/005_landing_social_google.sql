-- Social / Google fields for public landing
ALTER TABLE tenant_meta
  ADD COLUMN instagram_url VARCHAR(500) NULL AFTER descripcion_publica,
  ADD COLUMN google_place_id VARCHAR(255) NULL AFTER instagram_url,
  ADD COLUMN google_reviews_embed_url VARCHAR(2000) NULL AFTER google_place_id;

ALTER TABLE landing_secciones
  MODIFY COLUMN tipo ENUM(
    'HERO',
    'SERVICIOS',
    'PRODUCTOS',
    'PROFESIONALES',
    'NOSOTROS',
    'GALERIA',
    'INSTAGRAM',
    'RESENAS',
    'UBICACIONES',
    'CTA_RESERVA'
  ) NOT NULL;

INSERT IGNORE INTO landing_secciones (clave, tipo, titulo, variante, contenido_json, activa, orden) VALUES
  ('instagram', 'INSTAGRAM', 'Instagram', 'default', JSON_OBJECT('handle', '', 'profileUrl', '', 'posts', JSON_ARRAY()), 0, 35);

-- Light secondary default (avoid near-black secondary on light landing)
UPDATE tenant_estilos
SET color_secundario = '#EEF2FF'
WHERE color_secundario IS NULL
   OR LOWER(color_secundario) IN ('#27272a', '#000000', '#18181b', '#09090b');

