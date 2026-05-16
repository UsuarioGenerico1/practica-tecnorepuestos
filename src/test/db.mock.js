/**
 * db.mock.js
 * Base de datos en memoria para pruebas de integración.
 * Simula el comportamiento de MySQL sin necesidad de una conexión real.
 */

const db = {
  roles: [
    { id_rol: 1, nombre: "Administrador", descripcion: "Acceso total" },
    { id_rol: 2, nombre: "Vendedor", descripcion: "Gestión de ventas" },
  ],
  usuarios: [],
  proveedores: [],
  productos: [],
  compras: [],
  detalles_compra: [],
  clientes: [],
  ventas: [],
  detalles_venta: [],

  _nextId: {},

  nextId(tabla) {
    this._nextId[tabla] = (this._nextId[tabla] || 0) + 1;
    return this._nextId[tabla];
  },

  reset() {
    this.usuarios = [];
    this.proveedores = [];
    this.productos = [];
    this.compras = [];
    this.detalles_compra = [];
    this.clientes = [];
    this.ventas = [];
    this.detalles_venta = [];
    this._nextId = {};
  },
};

export default db;
