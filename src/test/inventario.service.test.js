/**
 * inventario.service.test.js
 * Pruebas unitarias — Módulo de Inventario
 * TecnoRepuestos S.A.
 *
 * Framework: Jest
 * Cubre: calcularStockDisponible, calcularTotalCompra, verificarAlertaStockMinimo
 *
 * Ejecutar: pnpm test
 */

import {
  calcularStockDisponible,
  calcularTotalCompra,
  verificarAlertaStockMinimo,
} from "../services/inventario.service.js";

// ─────────────────────────────────────────────────────────────────────────────
// BLOQUE 1: calcularStockDisponible
// ─────────────────────────────────────────────────────────────────────────────
describe("calcularStockDisponible", () => {
  // ── Flujos exitosos ──────────────────────────────────────────────────────
  test("devuelve stock restante y suficiente=true cuando hay existencias", () => {
    const resultado = calcularStockDisponible(20, 5);
    expect(resultado.disponible).toBe(15);
    expect(resultado.suficiente).toBe(true);
  });

  test("permite venta exacta (stock = cantidad solicitada)", () => {
    const resultado = calcularStockDisponible(10, 10);
    expect(resultado.disponible).toBe(0);
    expect(resultado.suficiente).toBe(true);
  });

  // ── Regla RN-04: bloqueo por stock insuficiente ───────────────────────────
  test("retorna suficiente=false y NO modifica el stock cuando no hay existencias", () => {
    const resultado = calcularStockDisponible(3, 10);
    expect(resultado.suficiente).toBe(false);
    expect(resultado.disponible).toBe(3); // stock no debe cambiar
  });

  test("retorna suficiente=false cuando el stock es cero", () => {
    const resultado = calcularStockDisponible(0, 1);
    expect(resultado.suficiente).toBe(false);
  });

  // ── Validaciones de entrada ───────────────────────────────────────────────
  test("lanza TypeError si stockActual no es número", () => {
    expect(() => calcularStockDisponible("20", 5)).toThrow(TypeError);
  });

  test("lanza TypeError si cantidadSalida no es número", () => {
    expect(() => calcularStockDisponible(20, null)).toThrow(TypeError);
  });

  test("lanza RangeError si el stock actual es negativo", () => {
    expect(() => calcularStockDisponible(-5, 1)).toThrow(RangeError);
  });

  test("lanza RangeError si la cantidad de salida es cero", () => {
    expect(() => calcularStockDisponible(10, 0)).toThrow(RangeError);
  });

  test("lanza RangeError si la cantidad de salida es negativa", () => {
    expect(() => calcularStockDisponible(10, -3)).toThrow(RangeError);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// BLOQUE 2: calcularTotalCompra
// ─────────────────────────────────────────────────────────────────────────────
describe("calcularTotalCompra", () => {
  // ── Flujos exitosos ──────────────────────────────────────────────────────
  test("calcula correctamente el total de una compra con un solo ítem", () => {
    const total = calcularTotalCompra([{ cantidad: 10, precio_unitario: 2.5 }]);
    expect(total).toBe(25);
  });

  test("calcula correctamente el total de una compra con múltiples ítems", () => {
    const detalles = [
      { cantidad: 5, precio_unitario: 3.0 },   // 15.00
      { cantidad: 2, precio_unitario: 10.0 },   // 20.00
      { cantidad: 1, precio_unitario: 7.5 },    //  7.50
    ];
    const total = calcularTotalCompra(detalles);
    expect(total).toBeCloseTo(42.5, 2);
  });

  test("maneja correctamente precios con decimales", () => {
    const total = calcularTotalCompra([{ cantidad: 3, precio_unitario: 1.99 }]);
    expect(total).toBeCloseTo(5.97, 2);
  });

  // ── Regla RN-06: validaciones de cantidad y precio ─────────────────────────
  test("lanza RangeError si la cantidad de una línea es cero", () => {
    expect(() =>
      calcularTotalCompra([{ cantidad: 0, precio_unitario: 5 }])
    ).toThrow(RangeError);
  });

  test("lanza RangeError si la cantidad de una línea es negativa", () => {
    expect(() =>
      calcularTotalCompra([{ cantidad: -2, precio_unitario: 5 }])
    ).toThrow(RangeError);
  });

  test("lanza RangeError si el precio unitario es cero", () => {
    expect(() =>
      calcularTotalCompra([{ cantidad: 5, precio_unitario: 0 }])
    ).toThrow(RangeError);
  });

  test("lanza RangeError si el precio unitario es negativo", () => {
    expect(() =>
      calcularTotalCompra([{ cantidad: 5, precio_unitario: -1.5 }])
    ).toThrow(RangeError);
  });

  // ── Validaciones del arreglo de entrada ──────────────────────────────────
  test("lanza TypeError si el argumento no es un arreglo", () => {
    expect(() => calcularTotalCompra("no es arreglo")).toThrow(TypeError);
  });

  test("lanza TypeError si el arreglo está vacío", () => {
    expect(() => calcularTotalCompra([])).toThrow(TypeError);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// BLOQUE 3: verificarAlertaStockMinimo
// ─────────────────────────────────────────────────────────────────────────────
describe("verificarAlertaStockMinimo", () => {
  // ── Flujos exitosos ──────────────────────────────────────────────────────
  test("retorna true cuando el stock es exactamente igual al mínimo", () => {
    expect(verificarAlertaStockMinimo(5, 5)).toBe(true);
  });

  test("retorna true cuando el stock es menor que el mínimo", () => {
    expect(verificarAlertaStockMinimo(2, 5)).toBe(true);
  });

  test("retorna false cuando el stock supera el mínimo", () => {
    expect(verificarAlertaStockMinimo(10, 5)).toBe(false);
  });

  test("retorna false cuando el stock mínimo es cero y hay existencias", () => {
    expect(verificarAlertaStockMinimo(1, 0)).toBe(false);
  });

  test("retorna true cuando ambos son cero (sin stock, sin mínimo)", () => {
    expect(verificarAlertaStockMinimo(0, 0)).toBe(true);
  });

  // ── Regla RN-03: validaciones del umbral ──────────────────────────────────
  test("lanza RangeError si stockMinimo no es entero", () => {
    expect(() => verificarAlertaStockMinimo(10, 2.5)).toThrow(RangeError);
  });

  test("lanza RangeError si stockMinimo es negativo", () => {
    expect(() => verificarAlertaStockMinimo(10, -1)).toThrow(RangeError);
  });

  test("lanza TypeError si algún parámetro no es número", () => {
    expect(() => verificarAlertaStockMinimo("10", 5)).toThrow(TypeError);
    expect(() => verificarAlertaStockMinimo(10, "5")).toThrow(TypeError);
  });
});
