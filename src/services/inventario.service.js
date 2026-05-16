/**
 * inventario.service.js
 * Servicio de lógica de negocio — Módulo de Inventario
 * TecnoRepuestos S.A.
 *
 * Contiene las reglas operativas puras relacionadas con el control
 * de existencias (RN-03, RN-04, RN-06).
 * No depende de la base de datos: recibe datos y retorna resultados.
 */

/**
 * Calcula el stock disponible después de aplicar una salida.
 *
 * Regla RN-04: el sistema debe bloquear ventas cuando la cantidad
 * solicitada supera el stock actual.
 *
 * @param {number} stockActual   - Existencias actuales del producto.
 * @param {number} cantidadSalida - Unidades que se desean retirar.
 * @returns {{ disponible: number, suficiente: boolean }}
 *   disponible  → stock resultante si la operación es válida.
 *   suficiente  → false cuando la venta debe bloquearse.
 */
function calcularStockDisponible(stockActual, cantidadSalida) {
  if (typeof stockActual !== "number" || typeof cantidadSalida !== "number") {
    throw new TypeError("stockActual y cantidadSalida deben ser números.");
  }
  if (stockActual < 0) {
    throw new RangeError("El stock actual no puede ser negativo.");
  }
  if (cantidadSalida <= 0) {
    throw new RangeError("La cantidad de salida debe ser mayor a cero.");
  }

  const suficiente = cantidadSalida <= stockActual;
  return {
    disponible: suficiente ? stockActual - cantidadSalida : stockActual,
    suficiente,
  };
}

/**
 * Calcula el total monetario de una compra a partir de sus líneas de detalle.
 *
 * Regla RN-06: cantidad y precio_unitario deben ser > 0.
 *
 * @param {Array<{ cantidad: number, precio_unitario: number }>} detalles
 * @returns {number} Monto total de la compra (suma de subtotales).
 */
function calcularTotalCompra(detalles) {
  if (!Array.isArray(detalles) || detalles.length === 0) {
    throw new TypeError("detalles debe ser un arreglo no vacío.");
  }

  return detalles.reduce((total, linea, index) => {
    const { cantidad, precio_unitario } = linea;

    if (typeof cantidad !== "number" || cantidad <= 0) {
      throw new RangeError(
        `Línea ${index + 1}: 'cantidad' debe ser un número mayor a cero.`
      );
    }
    if (typeof precio_unitario !== "number" || precio_unitario <= 0) {
      throw new RangeError(
        `Línea ${index + 1}: 'precio_unitario' debe ser un número mayor a cero.`
      );
    }

    return total + cantidad * precio_unitario;
  }, 0);
}

/**
 * Verifica si un producto ha alcanzado o superado el umbral de stock mínimo.
 *
 * Regla RN-03: el umbral debe ser un entero >= 0.
 *
 * @param {number} stockActual  - Existencias actuales.
 * @param {number} stockMinimo  - Umbral configurado por el administrador.
 * @returns {boolean} true si debe dispararse una alerta de stock bajo.
 */
function verificarAlertaStockMinimo(stockActual, stockMinimo) {
  if (typeof stockActual !== "number" || typeof stockMinimo !== "number") {
    throw new TypeError("Los parámetros deben ser números.");
  }
  if (!Number.isInteger(stockMinimo) || stockMinimo < 0) {
    throw new RangeError("stockMinimo debe ser un entero mayor o igual a cero.");
  }
  return stockActual <= stockMinimo;
}

export {
  calcularStockDisponible,
  calcularTotalCompra,
  verificarAlertaStockMinimo,
};
