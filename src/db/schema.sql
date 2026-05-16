-- ─────────────────────────────────────────────────────────────────────────────
-- schema.sql — Esquema de base de datos relacional
-- TecnoRepuestos S.A. · Gestión y Configuración del Software 2025-A
--
-- Ejecutar: mysql -u root -p tecnorepuestos < src/db/schema.sql
-- ─────────────────────────────────────────────────────────────────────────────

CREATE DATABASE IF NOT EXISTS tecnorepuestos
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE tecnorepuestos;

-- ─── Roles ────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS Roles (
  id_rol      INT          NOT NULL AUTO_INCREMENT,
  nombre      VARCHAR(50)  NOT NULL,
  descripcion TEXT,
  PRIMARY KEY (id_rol)
) ENGINE=InnoDB;

INSERT IGNORE INTO Roles (id_rol, nombre, descripcion) VALUES
  (1, 'Administrador', 'Acceso total a configuración, inventario, compras y ventas'),
  (2, 'Vendedor',      'Registro de ventas y consulta de inventario');

-- ─── Usuarios (personal interno) ──────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS Usuarios (
  id_usuario    INT          NOT NULL AUTO_INCREMENT,
  id_rol        INT          NOT NULL,
  nombres       VARCHAR(150) NOT NULL,
  correo        VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  PRIMARY KEY (id_usuario),
  CONSTRAINT fk_usuarios_rol FOREIGN KEY (id_rol) REFERENCES Roles (id_rol)
) ENGINE=InnoDB;

-- ─── Clientes (portal web) ────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS Clientes (
  id_cliente    INT          NOT NULL AUTO_INCREMENT,
  identificacion VARCHAR(20) NOT NULL UNIQUE,
  nombres       VARCHAR(150) NOT NULL,
  correo        VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  PRIMARY KEY (id_cliente)
) ENGINE=InnoDB;

-- ─── Proveedores ──────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS Proveedores (
  id_proveedor          INT         NOT NULL AUTO_INCREMENT,
  razon_social          VARCHAR(200) NOT NULL,
  identificacion_fiscal VARCHAR(20)  NOT NULL UNIQUE,
  telefono              VARCHAR(20),
  PRIMARY KEY (id_proveedor)
) ENGINE=InnoDB;

-- ─── Productos ────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS Productos (
  id_producto  INT            NOT NULL AUTO_INCREMENT,
  codigo       VARCHAR(50)    NOT NULL UNIQUE,   -- SKU único (RN-02)
  nombre       VARCHAR(200)   NOT NULL,
  categoria    VARCHAR(100)   NOT NULL,
  precio       DECIMAL(10,2)  NOT NULL,
  stock_actual INT            NOT NULL DEFAULT 0,
  stock_minimo INT            NOT NULL DEFAULT 0,  -- umbral alerta (RN-03)
  activo       TINYINT(1)     NOT NULL DEFAULT 1,  -- baja lógica (RN-01)
  PRIMARY KEY (id_producto),
  CONSTRAINT chk_precio        CHECK (precio       >  0),
  CONSTRAINT chk_stock_minimo  CHECK (stock_minimo >= 0)
) ENGINE=InnoDB;

-- ─── Compras (cabecera) ───────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS Compras (
  id_compra    INT           NOT NULL AUTO_INCREMENT,
  id_proveedor INT           NOT NULL,
  id_usuario   INT           NOT NULL,
  fecha        DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  monto_total  DECIMAL(10,2) NOT NULL,
  PRIMARY KEY (id_compra),
  CONSTRAINT fk_compras_proveedor FOREIGN KEY (id_proveedor) REFERENCES Proveedores (id_proveedor),
  CONSTRAINT fk_compras_usuario   FOREIGN KEY (id_usuario)   REFERENCES Usuarios    (id_usuario)
) ENGINE=InnoDB;

-- ─── Detalles de compra ───────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS Detalles_Compra (
  id_detalle_c  INT           NOT NULL AUTO_INCREMENT,
  id_compra     INT           NOT NULL,
  id_producto   INT           NOT NULL,
  cantidad      INT           NOT NULL,
  precio_unitario DECIMAL(10,2) NOT NULL,
  subtotal      DECIMAL(10,2) NOT NULL,
  PRIMARY KEY (id_detalle_c),
  CONSTRAINT fk_dc_compra   FOREIGN KEY (id_compra)   REFERENCES Compras   (id_compra),
  CONSTRAINT fk_dc_producto FOREIGN KEY (id_producto) REFERENCES Productos  (id_producto),
  CONSTRAINT chk_dc_cantidad CHECK (cantidad > 0),
  CONSTRAINT chk_dc_precio   CHECK (precio_unitario > 0)
) ENGINE=InnoDB;

-- ─── Ventas (cabecera) ────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS Ventas (
  id_venta    INT           NOT NULL AUTO_INCREMENT,
  id_cliente  INT           NOT NULL,
  id_usuario  INT           NOT NULL,
  fecha       DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  estado      VARCHAR(30)   NOT NULL DEFAULT 'Recibido',
  monto_total DECIMAL(10,2) NOT NULL,
  PRIMARY KEY (id_venta),
  CONSTRAINT fk_ventas_cliente  FOREIGN KEY (id_cliente) REFERENCES Clientes  (id_cliente),
  CONSTRAINT fk_ventas_usuario  FOREIGN KEY (id_usuario) REFERENCES Usuarios   (id_usuario)
) ENGINE=InnoDB;

-- ─── Detalles de venta ────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS Detalles_Venta (
  id_detalle_v  INT           NOT NULL AUTO_INCREMENT,
  id_venta      INT           NOT NULL,
  id_producto   INT           NOT NULL,
  cantidad      INT           NOT NULL,
  precio_unitario DECIMAL(10,2) NOT NULL,
  subtotal      DECIMAL(10,2) NOT NULL,
  PRIMARY KEY (id_detalle_v),
  CONSTRAINT fk_dv_venta    FOREIGN KEY (id_venta)    REFERENCES Ventas    (id_venta),
  CONSTRAINT fk_dv_producto FOREIGN KEY (id_producto) REFERENCES Productos (id_producto)
) ENGINE=InnoDB;
