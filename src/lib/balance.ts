// src/lib/balance.ts
// Cálculo del balance a partir de las filas tal como las devuelve la API (snake_case).

export interface BalanceFilters {
  fechaInicio: string;
  fechaFin: string;
  operarioId: string;
}

// GET /api/movimientos
export interface MovimientoRow {
  id: number | string;
  motivo: string;
  documento?: string | null;
  fecha_actual: string;
  nombre_proveedor?: string | null;
  productoId?: string | null;
  descripcion_item?: string | null;
  cantidad: number | string;
  valor_total: number | string;
}

// GET /api/procesos
export interface ProcesoRow {
  id: number | string;
  fecha_proceso: string;
  identificacion_operario: number | string;
  producto_procesar: number | string;
  kg_procesar: number | string;
  costo_total_proceso: number | string;
}

// GET /api/ventas
export interface VentaRow {
  id: number | string;
  numero_venta?: string | null;
  fecha: string;
  cliente?: string | null;
  producto_codigo?: string | null;
  cantidad?: number | string;
  total: number | string;
}

const num = (v: unknown) => Number(v) || 0;
const dia = (f?: string | null) => (f ?? "").slice(0, 10);

export function calculateBalance(
  movimientos: MovimientoRow[],
  procesos: ProcesoRow[],
  ventas: VentaRow[],
  filters: BalanceFilters
) {
  const validRange = !filters.fechaInicio || !filters.fechaFin || filters.fechaInicio <= filters.fechaFin;

  // Un registro sin fecha nunca rompe el cálculo: solo entra si no hay filtro de fechas
  const inRange = (fecha?: string | null) => {
    if (!validRange) return false;
    const d = dia(fecha);
    if (!d) return !filters.fechaInicio && !filters.fechaFin;
    return (!filters.fechaInicio || d >= filters.fechaInicio) && (!filters.fechaFin || d <= filters.fechaFin);
  };

  const transacciones = movimientos.filter(m => inRange(m.fecha_actual));
  const producciones = procesos.filter(
    p => inRange(p.fecha_proceso) && (!filters.operarioId || String(p.identificacion_operario) === filters.operarioId)
  );
  const ventasPeriodo = ventas.filter(v => inRange(v.fecha));

  const compras = transacciones.filter(m => m.motivo === "EAC").reduce((sum, m) => sum + num(m.valor_total), 0);
  const otrosGastos = transacciones.filter(m => m.motivo !== "EAC").reduce((sum, m) => sum + num(m.valor_total), 0);
  const manoObra = producciones.reduce((sum, p) => sum + num(p.costo_total_proceso), 0);
  const ingresos = ventasPeriodo.reduce((sum, v) => sum + num(v.total), 0);
  const gastos = compras + otrosGastos + manoObra;

  return { validRange, transacciones, producciones, ventasPeriodo, compras, otrosGastos, manoObra, ingresos, gastos, diferencia: ingresos - gastos };
}
