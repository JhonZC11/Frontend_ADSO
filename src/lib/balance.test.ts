/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import { calculateBalance } from "./balance";
import type { MovimientoRow, ProcesoRow, VentaRow } from "./balance";

const movement = (id: string, fecha: string, motivo: string, valorTotal: number): MovimientoRow => ({
  id, fecha_actual: fecha, motivo, valor_total: valorTotal, documento: id, nombre_proveedor: null, descripcion_item: "", cantidad: 1,
});
const production = (id: string, fecha: string, operarioId: string, costoTotal: number): ProcesoRow => ({
  id, fecha_proceso: fecha, identificacion_operario: operarioId, producto_procesar: "1", kg_procesar: 10, costo_total_proceso: costoTotal,
});
const sale = (id: string, fecha: string, total: number): VentaRow => ({
  id, fecha, total, numero_venta: id, cliente: "Cliente", producto_codigo: "MP-001", cantidad: 1,
});
const filters = { fechaInicio: "2026-11-30", fechaFin: "2026-11-30", operarioId: "" };

describe("Balance del período", () => {
  test("resta compras, otros gastos y mano de obra a ventas netas", () => {
    const result = calculateBalance([movement("1", "2026-11-30", "EAC", 10000), movement("2", "2026-11-30", "GM", 1000)], [production("1", "2026-11-30", "1", 2000)], [sale("1", "2026-11-30", 20000)], filters);
    expect(result.compras).toBe(10000);
    expect(result.otrosGastos).toBe(1000);
    expect(result.manoObra).toBe(2000);
    expect(result.ingresos).toBe(20000);
    expect(result.diferencia).toBe(7000);
  });
  test("incluye ambos extremos del rango y excluye fechas fuera del período", () => {
    const result = calculateBalance([movement("1", "2026-11-29", "EAC", 10000), movement("2", "2026-11-30", "EAC", 500)], [production("1", "2026-12-02", "1", 2000)], [sale("1", "2026-12-01", 1500), sale("2", "2026-12-02", 9000)], { ...filters, fechaFin: "2026-12-01" });
    expect(result.diferencia).toBe(1000);
    expect(result.producciones).toHaveLength(0);
  });
  test("seleccionar operario limita mano de obra sin atribuirle compras o ventas", () => {
    const result = calculateBalance([movement("1", "2026-11-30", "EAC", 10000)], [production("1", "2026-11-30", "1", 2000), production("2", "2026-11-30", "2", 3000)], [sale("1", "2026-11-30", 20000)], { ...filters, operarioId: "2" });
    expect(result.manoObra).toBe(3000);
    expect(result.compras).toBe(10000);
    expect(result.ingresos).toBe(20000);
    expect(result.diferencia).toBe(7000);
  });
  test("un rango invertido es inválido y no devuelve registros", () => {
    const result = calculateBalance([], [], [sale("1", "2026-11-30", 100)], { ...filters, fechaInicio: "2026-12-01" });
    expect(result.validRange).toBe(false);
    expect(result.ventasPeriodo).toHaveLength(0);
  });
  test("conserva una diferencia negativa si los gastos superan las ventas", () => {
    expect(calculateBalance([movement("1", "2026-11-30", "EAC", 10000)], [], [sale("1", "2026-11-30", 4000)], filters).diferencia).toBe(-6000);
  });
  test("un registro sin fecha no rompe el cálculo", () => {
    const sinFecha = { ...movement("1", "2026-11-30", "EAC", 100), fecha_actual: undefined as unknown as string };
    const result = calculateBalance([sinFecha], [], [], filters);
    expect(result.transacciones).toHaveLength(0);
  });
});
