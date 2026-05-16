/**
 * productos.integration.test.js
 * Prueba de integración — Caso de uso CU-01: Registrar Producto
 * TecnoRepuestos S.A.
 *
 * Verifica que el flujo completo de registro de un producto
 * (validación → persistencia → respuesta) funcione correctamente,
 * incluyendo la regla RN-02 (unicidad de código SKU).
 *
 * Usa una base de datos en memoria (db.mock.js) para no requerir MySQL.
 */

import db from "./db.mock.js";
import {
  calcularStockDisponible,
  verificarAlertaStockMinimo,
} from "../services/inventario.service.js";

// ─────────────────────────────────────────────────────────────────────────────
// Simulación de la capa de servicio de productos (lógica que irá en
// src/services/productos.service.js una vez se integre la BD real)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Registra un nuevo producto aplicando las reglas del negocio.
 * @param {{ codigo, nombre, categoria, precio, stock_minimo }} datos
 * @returns {{ ok: boolean, mensaje: string, id?: number }}
 */
function registrarProducto(datos) {
  const { codigo, nombre, categoria, precio, stock_minimo } = datos;

  // Validar campos obligatorios
  if (!codigo || !nombre || !categoria) {
    return { ok: false, mensaje: "Error: Datos obligatorios ausentes o inválidos." };
  }
  if (typeof precio !== "number" || precio <= 0) {
    return { ok: false, mensaje: "Error: El precio debe ser mayor a cero." };
  }
  if (!Number.isInteger(stock_minimo) || stock_minimo < 0) {
    return { ok: false, mensaje: "Error: stock_minimo debe ser un entero >= 0." };
  }

  // RN-02: unicidad del código SKU
  const duplicado = db.productos.find((p) => p.codigo === codigo);
  if (duplicado) {
    return { ok: false, mensaje: "Error: El código ya se encuentra asignado a otro producto." };
  }

  const id = db.nextId("productos");
  db.productos.push({ id_producto: id, codigo, nombre, categoria, precio, stock_actual: 0, stock_minimo });

  return { ok: true, mensaje: "Producto registrado correctamente.", id };
}

/**
 * Registra una compra a proveedor y actualiza el stock (CU-04).
 * @param {{ id_proveedor, id_usuario, productos: [{id_producto, cantidad, precio_unitario}] }} datos
 */
function registrarCompra(datos) {
  const { id_proveedor, id_usuario, productos } = datos;

  if (!id_proveedor || !id_usuario || !Array.isArray(productos) || productos.length === 0) {
    return { ok: false, mensaje: "Error: Datos de compra incompletos." };
  }

  // RN-06: cantidad y precio > 0
  for (const linea of productos) {
    if (linea.cantidad <= 0 || linea.precio_unitario <= 0) {
      return { ok: false, mensaje: "La cantidad y el precio deben ser mayores a cero." };
    }
  }

  // RN-07: transacción atómica simulada
  const monto_total = productos.reduce(
    (t, l) => t + l.cantidad * l.precio_unitario, 0
  );
  const id_compra = db.nextId("compras");

  db.compras.push({ id_compra, id_proveedor, id_usuario, fecha: new Date(), monto_total });

  for (const linea of productos) {
    const id_detalle_c = db.nextId("detalles_compra");
    db.detalles_compra.push({
      id_detalle_c, id_compra,
      id_producto: linea.id_producto,
      cantidad: linea.cantidad,
      precio_unitario: linea.precio_unitario,
      subtotal: linea.cantidad * linea.precio_unitario,
    });
    // Incrementar stock (RF-07)
    const producto = db.productos.find((p) => p.id_producto === linea.id_producto);
    if (producto) producto.stock_actual += linea.cantidad;
  }

  return { ok: true, mensaje: "Compra procesada e inventario actualizado.", id_compra };
}

/**
 * Registra una venta aplicando la validación obligatoria de stock (CU-05).
 */
function registrarVenta(datos) {
  const { id_cliente, id_usuario, productos } = datos;

  if (!id_cliente || !id_usuario || !Array.isArray(productos) || productos.length === 0) {
    return { ok: false, mensaje: "Error: Datos de venta incompletos." };
  }

  // RN-04: validar stock antes de procesar
  for (const linea of productos) {
    const producto = db.productos.find((p) => p.id_producto === linea.id_producto);
    if (!producto) {
      return { ok: false, mensaje: `Producto ${linea.id_producto} no encontrado.` };
    }
    const { suficiente } = calcularStockDisponible(producto.stock_actual, linea.cantidad);
    if (!suficiente) {
      return {
        ok: false,
        mensaje: `Operación rechazada: Stock insuficiente para "${producto.nombre}".`,
      };
    }
  }

  const id_venta = db.nextId("ventas");
  let monto_total = 0;

  db.ventas.push({ id_venta, id_cliente, id_usuario, fecha: new Date(), estado: "Recibido", monto_total: 0 });

  for (const linea of productos) {
    const producto = db.productos.find((p) => p.id_producto === linea.id_producto);
    const subtotal = linea.cantidad * producto.precio;
    monto_total += subtotal;

    db.detalles_venta.push({
      id_detalle_v: db.nextId("detalles_venta"),
      id_venta,
      id_producto: linea.id_producto,
      cantidad: linea.cantidad,
      precio_unitario: producto.precio,
      subtotal,
    });

    // Descontar stock
    producto.stock_actual -= linea.cantidad;

    // RF-04: disparar alerta si cae al mínimo
    if (verificarAlertaStockMinimo(producto.stock_actual, producto.stock_minimo)) {
      producto._alerta = true;
    }
  }

  // Actualizar monto total
  db.ventas.find((v) => v.id_venta === id_venta).monto_total = monto_total;

  return { ok: true, mensaje: "Venta procesada con éxito.", id_venta };
}

// ─────────────────────────────────────────────────────────────────────────────
// PRUEBAS DE INTEGRACIÓN
// ─────────────────────────────────────────────────────────────────────────────

beforeEach(() => db.reset());

// ── CU-01: Registrar Producto ─────────────────────────────────────────────
describe("Integración — CU-01: Registrar Producto", () => {
  test("registra un producto correctamente y lo persiste en la BD", () => {
    const res = registrarProducto({
      codigo: "HDMI-2M-01",
      nombre: "Cable HDMI 2m",
      categoria: "Cables",
      precio: 8.5,
      stock_minimo: 5,
    });

    expect(res.ok).toBe(true);
    expect(res.mensaje).toMatch(/registrado correctamente/i);
    expect(db.productos).toHaveLength(1);
    expect(db.productos[0].stock_actual).toBe(0); // stock inicial siempre en 0
    expect(db.productos[0].codigo).toBe("HDMI-2M-01");
  });

  test("bloquea el registro si el código SKU ya existe (RN-02)", () => {
    registrarProducto({ codigo: "HDMI-2M-01", nombre: "Cable HDMI 2m", categoria: "Cables", precio: 8.5, stock_minimo: 5 });
    const res = registrarProducto({ codigo: "HDMI-2M-01", nombre: "Otro Cable", categoria: "Cables", precio: 9.0, stock_minimo: 3 });

    expect(res.ok).toBe(false);
    expect(res.mensaje).toMatch(/código ya se encuentra/i);
    expect(db.productos).toHaveLength(1); // no se duplicó
  });

  test("rechaza el producto si faltan campos obligatorios", () => {
    const res = registrarProducto({ codigo: "", nombre: "Cable HDMI", categoria: "Cables", precio: 5, stock_minimo: 2 });
    expect(res.ok).toBe(false);
    expect(res.mensaje).toMatch(/obligatorios/i);
  });

  test("rechaza el producto si el precio es cero o negativo", () => {
    const res = registrarProducto({ codigo: "TEST-01", nombre: "Test", categoria: "Cables", precio: 0, stock_minimo: 2 });
    expect(res.ok).toBe(false);
  });
});

// ── CU-04: Registrar Compra ───────────────────────────────────────────────
describe("Integración — CU-04: Registrar Compra y actualización de stock", () => {
  test("registra una compra e incrementa el stock automáticamente (RF-07)", () => {
    registrarProducto({ codigo: "USB-C-01", nombre: "Cable USB-C 1m", categoria: "Cables", precio: 4.0, stock_minimo: 3 });
    const producto = db.productos[0];

    const res = registrarCompra({
      id_proveedor: 1,
      id_usuario: 1,
      productos: [{ id_producto: producto.id_producto, cantidad: 50, precio_unitario: 1.8 }],
    });

    expect(res.ok).toBe(true);
    expect(res.mensaje).toMatch(/inventario actualizado/i);
    expect(producto.stock_actual).toBe(50);   // stock fue incrementado
    expect(db.compras).toHaveLength(1);
    expect(db.detalles_compra).toHaveLength(1);
    expect(db.detalles_compra[0].subtotal).toBe(90); // 50 × 1.80
  });

  test("bloquea la compra si la cantidad es cero (RN-06)", () => {
    registrarProducto({ codigo: "USB-C-01", nombre: "Cable USB-C 1m", categoria: "Cables", precio: 4.0, stock_minimo: 3 });
    const producto = db.productos[0];

    const res = registrarCompra({
      id_proveedor: 1,
      id_usuario: 1,
      productos: [{ id_producto: producto.id_producto, cantidad: 0, precio_unitario: 1.8 }],
    });

    expect(res.ok).toBe(false);
    expect(producto.stock_actual).toBe(0); // no se modificó
  });
});

// ── CU-05: Registrar Venta ────────────────────────────────────────────────
describe("Integración — CU-05: Registrar Venta con validación de stock", () => {
  beforeEach(() => {
    // Preparar: producto con stock tras una compra
    registrarProducto({ codigo: "HDMI-2M-01", nombre: "Cable HDMI 2m", categoria: "Cables", precio: 8.5, stock_minimo: 5 });
    const prod = db.productos[0];
    registrarCompra({ id_proveedor: 1, id_usuario: 1, productos: [{ id_producto: prod.id_producto, cantidad: 20, precio_unitario: 4.0 }] });
  });

  test("procesa la venta y descuenta el stock correctamente (RF-09)", () => {
    const producto = db.productos[0];
    const stockPrevio = producto.stock_actual;

    const res = registrarVenta({
      id_cliente: 1,
      id_usuario: 2,
      productos: [{ id_producto: producto.id_producto, cantidad: 3 }],
    });

    expect(res.ok).toBe(true);
    expect(res.mensaje).toMatch(/procesada con éxito/i);
    expect(producto.stock_actual).toBe(stockPrevio - 3);
    expect(db.ventas).toHaveLength(1);
    expect(db.ventas[0].monto_total).toBe(25.5); // 3 × 8.50
  });

  test("bloquea la venta cuando el stock es insuficiente (RN-04)", () => {
    const producto = db.productos[0];
    const stockPrevio = producto.stock_actual;

    const res = registrarVenta({
      id_cliente: 1,
      id_usuario: 2,
      productos: [{ id_producto: producto.id_producto, cantidad: 999 }],
    });

    expect(res.ok).toBe(false);
    expect(res.mensaje).toMatch(/stock insuficiente/i);
    expect(producto.stock_actual).toBe(stockPrevio); // stock sin cambios
    expect(db.ventas).toHaveLength(0);
  });

  test("activa alerta visual cuando el stock cae al mínimo (RF-04)", () => {
    const producto = db.productos[0]; // stock_minimo = 5, stock_actual = 20

    registrarVenta({
      id_cliente: 1,
      id_usuario: 2,
      productos: [{ id_producto: producto.id_producto, cantidad: 16 }], // deja stock en 4 < 5
    });

    expect(producto._alerta).toBe(true);
  });
});
