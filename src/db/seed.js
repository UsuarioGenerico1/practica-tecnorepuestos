/**
 * seed.js
 * Script de datos iniciales — TecnoRepuestos S.A.
 * ─────────────────────────────────────────────────
 * Ejecutar: node src/db/seed.js
 *
 * Este script cubre los 4 pasos del Manual de Operación (Práctica 1.1.7):
 *   1. Crear el primer usuario administrador
 *   2. Registrar el primer producto
 *   3. Registrar una compra de ejemplo
 *   4. Registrar una venta de ejemplo
 *
 * REQUISITO: tener MySQL activo y el archivo .env configurado.
 * Instalar dependencias primero: pnpm install
 */

require("dotenv").config();
const mysql = require("mysql2/promise");
const bcrypt = require("bcrypt");

// ─── Configuración de conexión ────────────────────────────────────────────────
const DB_CONFIG = {
  host:     process.env.DB_HOST     || "localhost",
  port:     parseInt(process.env.DB_PORT) || 3306,
  user:     process.env.DB_USER     || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME     || "tecnorepuestos",
  multipleStatements: true,
};

// ─── Helper de log ────────────────────────────────────────────────────────────
function log(emoji, msg) {
  console.log(`${emoji}  ${msg}`);
}
function ok(msg)   { log("✅", msg); }
function info(msg) { log("ℹ️ ", msg); }
function warn(msg) { log("⚠️ ", msg); }

// ─────────────────────────────────────────────────────────────────────────────
async function main() {
  let conn;
  try {
    conn = await mysql.createConnection(DB_CONFIG);
    log("🔌", `Conectado a MySQL → base de datos: ${DB_CONFIG.database}\n`);

    // ════════════════════════════════════════════════════════════════════════
    // PASO 1 — Crear el primer usuario administrador
    // ════════════════════════════════════════════════════════════════════════
    console.log("━━━ PASO 1: Crear usuario administrador ─────────────────────");

    // Verificar que el rol 'Administrador' exista
    const [roles] = await conn.execute(
      "SELECT id_rol FROM Roles WHERE nombre = ? LIMIT 1",
      ["Administrador"]
    );
    if (roles.length === 0) {
      throw new Error(
        "No se encontró el rol 'Administrador'. Ejecuta primero el script schema.sql."
      );
    }
    const idRolAdmin = roles[0].id_rol;

    const adminEmail = "admin@tecnorepuestos.com";
    const [adminExiste] = await conn.execute(
      "SELECT id_usuario FROM Usuarios WHERE correo = ? LIMIT 1",
      [adminEmail]
    );

    let idAdmin;
    if (adminExiste.length > 0) {
      idAdmin = adminExiste[0].id_usuario;
      warn(`El administrador '${adminEmail}' ya existe (id=${idAdmin}). Se omite la creación.`);
    } else {
      const passwordPlano = "Admin@1234";
      const passwordHash  = await bcrypt.hash(passwordPlano, 12);

      const [resultado] = await conn.execute(
        "INSERT INTO Usuarios (id_rol, nombres, correo, password_hash) VALUES (?, ?, ?, ?)",
        [idRolAdmin, "Administrador Principal", adminEmail, passwordHash]
      );
      idAdmin = resultado.insertId;
      ok(`Administrador creado → id=${idAdmin}`);
      info(`   Correo   : ${adminEmail}`);
      info(`   Contraseña: ${passwordPlano}  (cámbiala en producción)`);
    }

    // ════════════════════════════════════════════════════════════════════════
    // PASO 2 — Registrar el primer producto
    // ════════════════════════════════════════════════════════════════════════
    console.log("\n━━━ PASO 2: Registrar el primer producto ────────────────────");

    const skuProducto = "HDMI-2M-BLK";
    const [productoExiste] = await conn.execute(
      "SELECT id_producto FROM Productos WHERE codigo = ? LIMIT 1",
      [skuProducto]
    );

    let idProducto;
    if (productoExiste.length > 0) {
      idProducto = productoExiste[0].id_producto;
      warn(`El producto con SKU '${skuProducto}' ya existe (id=${idProducto}). Se omite el registro.`);
    } else {
      const [resultado] = await conn.execute(
        `INSERT INTO Productos (codigo, nombre, categoria, precio, stock_actual, stock_minimo)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [skuProducto, "Cable HDMI 2m Negro", "Cables", 8.50, 0, 5]
      );
      idProducto = resultado.insertId;
      ok(`Producto registrado → id=${idProducto}`);
      info(`   SKU        : ${skuProducto}`);
      info(`   Nombre     : Cable HDMI 2m Negro`);
      info(`   Categoría  : Cables`);
      info(`   Precio     : $8.50`);
      info(`   Stock mín. : 5 unidades`);
      info(`   Stock actual: 0 (se actualiza con la compra)`);
    }

    // ════════════════════════════════════════════════════════════════════════
    // PASO 3 — Registrar una compra de ejemplo
    // Crea/reutiliza un proveedor y registra la compra con transacción atómica
    // ════════════════════════════════════════════════════════════════════════
    console.log("\n━━━ PASO 3: Registrar una compra de ejemplo ─────────────────");

    // Asegurar que el proveedor exista
    const rucProveedor = "0912345678001";
    const [provExiste] = await conn.execute(
      "SELECT id_proveedor FROM Proveedores WHERE identificacion_fiscal = ? LIMIT 1",
      [rucProveedor]
    );

    let idProveedor;
    if (provExiste.length > 0) {
      idProveedor = provExiste[0].id_proveedor;
      info(`Proveedor existente reutilizado (id=${idProveedor}).`);
    } else {
      const [r] = await conn.execute(
        "INSERT INTO Proveedores (razon_social, identificacion_fiscal, telefono) VALUES (?, ?, ?)",
        ["ElectroDistribuidores Cía. Ltda.", rucProveedor, "042-555-1234"]
      );
      idProveedor = r.insertId;
      ok(`Proveedor creado → id=${idProveedor} (ElectroDistribuidores Cía. Ltda.)`);
    }

    const cantidadCompra   = 50;
    const costoUnitario    = 4.20;
    const montoTotalCompra = cantidadCompra * costoUnitario;

    // Transacción atómica — RN-07
    await conn.beginTransaction();
    try {
      const [resCompra] = await conn.execute(
        `INSERT INTO Compras (id_proveedor, id_usuario, fecha, monto_total)
         VALUES (?, ?, NOW(), ?)`,
        [idProveedor, idAdmin, montoTotalCompra]
      );
      const idCompra = resCompra.insertId;

      await conn.execute(
        `INSERT INTO Detalles_Compra (id_compra, id_producto, cantidad, precio_unitario, subtotal)
         VALUES (?, ?, ?, ?, ?)`,
        [idCompra, idProducto, cantidadCompra, costoUnitario, montoTotalCompra]
      );

      // RF-07: incrementar stock automáticamente
      await conn.execute(
        "UPDATE Productos SET stock_actual = stock_actual + ? WHERE id_producto = ?",
        [cantidadCompra, idProducto]
      );

      await conn.commit();
      ok(`Compra registrada → id_compra=${idCompra}`);
      info(`   Proveedor  : ElectroDistribuidores Cía. Ltda.`);
      info(`   Producto   : ${cantidadCompra} × Cable HDMI 2m Negro @ $${costoUnitario}`);
      info(`   Total      : $${montoTotalCompra.toFixed(2)}`);
      info(`   Stock actualizado a: ${cantidadCompra} unidades`);
    } catch (err) {
      await conn.rollback();
      throw new Error(`Compra fallida (rollback ejecutado): ${err.message}`);
    }

    // ════════════════════════════════════════════════════════════════════════
    // PASO 4 — Registrar una venta de ejemplo
    // Crea/reutiliza un cliente y procesa la venta con validación de stock
    // ════════════════════════════════════════════════════════════════════════
    console.log("\n━━━ PASO 4: Registrar una venta de ejemplo ──────────────────");

    const cedulaCliente = "0987654321";
    const [clienteExiste] = await conn.execute(
      "SELECT id_cliente FROM Clientes WHERE identificacion = ? LIMIT 1",
      [cedulaCliente]
    );

    let idCliente;
    if (clienteExiste.length > 0) {
      idCliente = clienteExiste[0].id_cliente;
      info(`Cliente existente reutilizado (id=${idCliente}).`);
    } else {
      const passCliente = await bcrypt.hash("Cliente@2025", 12);
      const [r] = await conn.execute(
        `INSERT INTO Clientes (identificacion, nombres, correo, password_hash)
         VALUES (?, ?, ?, ?)`,
        [cedulaCliente, "Juan Pérez", "juan.perez@email.com", passCliente]
      );
      idCliente = r.insertId;
      ok(`Cliente creado → id=${idCliente} (Juan Pérez)`);
    }

    const cantidadVenta = 2;

    // RN-04: obtener stock actual y validar
    const [stockRows] = await conn.execute(
      "SELECT stock_actual, precio FROM Productos WHERE id_producto = ? LIMIT 1",
      [idProducto]
    );
    const { stock_actual, precio } = stockRows[0];

    if (cantidadVenta > stock_actual) {
      throw new Error(
        `Stock insuficiente: se solicitan ${cantidadVenta} pero solo hay ${stock_actual} disponibles.`
      );
    }

    const subtotalVenta    = cantidadVenta * precio;
    const montoTotalVenta  = subtotalVenta;

    // Obtener rol 'Vendedor' para registrar un vendedor de ejemplo
    const [rolesVendedor] = await conn.execute(
      "SELECT id_rol FROM Roles WHERE nombre = ? LIMIT 1",
      ["Vendedor"]
    );
    const idRolVendedor = rolesVendedor.length > 0 ? rolesVendedor[0].id_rol : idRolAdmin;

    // Crear vendedor de ejemplo si no existe
    const vendedorEmail = "vendedor@tecnorepuestos.com";
    const [vendedorExiste] = await conn.execute(
      "SELECT id_usuario FROM Usuarios WHERE correo = ? LIMIT 1",
      [vendedorEmail]
    );

    let idVendedor;
    if (vendedorExiste.length > 0) {
      idVendedor = vendedorExiste[0].id_usuario;
    } else {
      const passVend = await bcrypt.hash("Vendedor@1234", 12);
      const [r] = await conn.execute(
        "INSERT INTO Usuarios (id_rol, nombres, correo, password_hash) VALUES (?, ?, ?, ?)",
        [idRolVendedor, "María López", vendedorEmail, passVend]
      );
      idVendedor = r.insertId;
      ok(`Vendedor creado → id=${idVendedor} (María López)`);
    }

    // Transacción atómica de venta — RN-05
    await conn.beginTransaction();
    try {
      const [resVenta] = await conn.execute(
        `INSERT INTO Ventas (id_cliente, id_usuario, fecha, estado, monto_total)
         VALUES (?, ?, NOW(), ?, ?)`,
        [idCliente, idVendedor, "Recibido", montoTotalVenta]
      );
      const idVenta = resVenta.insertId;

      await conn.execute(
        `INSERT INTO Detalles_Venta (id_venta, id_producto, cantidad, precio_unitario, subtotal)
         VALUES (?, ?, ?, ?, ?)`,
        [idVenta, idProducto, cantidadVenta, precio, subtotalVenta]
      );

      // RF-09: descontar stock
      await conn.execute(
        "UPDATE Productos SET stock_actual = stock_actual - ? WHERE id_producto = ?",
        [cantidadVenta, idProducto]
      );

      // RF-04: verificar alerta de stock mínimo
      const [stockPostVenta] = await conn.execute(
        "SELECT stock_actual, stock_minimo FROM Productos WHERE id_producto = ?",
        [idProducto]
      );
      const { stock_actual: stockFinal, stock_minimo } = stockPostVenta[0];

      await conn.commit();

      ok(`Venta registrada → id_venta=${idVenta}`);
      info(`   Cliente    : Juan Pérez`);
      info(`   Vendedor   : María López`);
      info(`   Producto   : ${cantidadVenta} × Cable HDMI 2m Negro @ $${precio}`);
      info(`   Total      : $${montoTotalVenta.toFixed(2)}`);
      info(`   Estado     : Recibido`);
      info(`   Stock final: ${stockFinal} unidades`);

      if (stockFinal <= stock_minimo) {
        warn(`⚠ Stock bajo el mínimo (${stockFinal} ≤ ${stock_minimo}) — se dispararía alerta al administrador.`);
      }
    } catch (err) {
      await conn.rollback();
      throw new Error(`Venta fallida (rollback ejecutado): ${err.message}`);
    }

    // ════════════════════════════════════════════════════════════════════════
    console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    ok("Seed completado exitosamente. El sistema está listo para usar.");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

  } catch (error) {
    console.error("\n❌ ERROR en seed.js:", error.message);
    process.exit(1);
  } finally {
    if (conn) await conn.end();
  }
}

main();
