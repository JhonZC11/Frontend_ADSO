// src/services/balanceApi.ts
// Carga desde la API los datos que necesita la página de Balance.

import { fetchProcesos } from "@/services/procesoApi";
import { fetchVentas } from "@/services/ventaService";
import { getProductos } from "@/services/productoApi";
import type { Producto } from "@/types";
import type { MovimientoRow, ProcesoRow, VentaRow } from "@/lib/balance";

const API_URL = "http://127.0.0.1:8000/api";

export interface DatosBalance {
  movimientos: MovimientoRow[];
  procesos: ProcesoRow[];
  ventas: VentaRow[];
  productos: Producto[];
}

const fetchMovimientos = async (): Promise<MovimientoRow[]> => {
  const res = await fetch(`${API_URL}/movimientos`, { headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error("Error al obtener los movimientos");
  return res.json();
};

export const fetchDatosBalance = async (): Promise<DatosBalance> => {
  const [movimientos, procesos, ventas, productos] = await Promise.all([
    fetchMovimientos(),
    fetchProcesos(),
    fetchVentas(),
    getProductos(),
  ]);

  return {
    movimientos,
    procesos: procesos as unknown as ProcesoRow[],
    ventas: ventas as unknown as VentaRow[],
    productos,
  };
};
