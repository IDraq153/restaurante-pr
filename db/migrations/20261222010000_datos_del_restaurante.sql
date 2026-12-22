-- migrate:up

-- Lo que el administrador publica desde el panel (ver configs/almacen_datos.js).
-- 'actual' es lo que ve el público; 'danado-...' son copias de datos que no se pudieron leer.
CREATE TABLE restaurant_data (
  id   VARCHAR(40) PRIMARY KEY,
  data JSONB       NOT NULL
);
INSERT INTO restaurant_data (id, data) VALUES ('actual', '{"menus": []}');

-- migrate:down

DROP TABLE restaurant_data;
