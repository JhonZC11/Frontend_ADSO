// src/services/cajaApi.ts

const API_URL = "http://127.0.0.1:8000/api/cajas";

export interface Caja {
  id: number;
  fecha: string; // "YYYY-MM-DD"
  turno: number;
  estado: "abierta" | "cerrada";
  base_inicial: number;
  total_ventas: number;
  num_ventas: number;
  esperado: number;
  efectivo_fisico: number | null;
  diferencia: number | null;
  notas: string | null;
  abierta_at: string | null;
  cerrada_at: string | null;
}

export interface EstadoCaja {
  abierta: Caja | null; // turno abierto ahora mismo (de cualquier día)
  turnos_hoy: Caja[];   // turnos ya cerrados de la fecha consultada
}

const JSON_HEADERS = { "Content-Type": "application/json", Accept: "application/json" };

// Laravel devuelve { message, errors } cuando algo falla: se lanza tal cual
const parsear = async <T,>(res: Response, mensajeDefecto: string): Promise<T> => {
  if (!res.ok) {
    const error = await res.json().catch(() => null);
    throw error ?? new Error(mensajeDefecto);
  }
  return res.json();
};

export const fetchCajas = async (): Promise<Caja[]> => {
  const res = await fetch(API_URL, { headers: { Accept: "application/json" } });
  return parsear(res, "Error al obtener las cajas");
};

export const fetchEstadoCaja = async (fecha: string): Promise<EstadoCaja> => {
  const res = await fetch(`${API_URL}/estado/${fecha}`, { headers: { Accept: "application/json" } });
  return parsear(res, "Error al consultar la caja");
};

export const abrirCaja = async (data: { fecha: string; base_inicial: number }): Promise<Caja> => {
  const res = await fetch(API_URL, {
    method: "POST",
    headers: JSON_HEADERS,
    body: JSON.stringify(data),
  });
  const json = await parsear<{ data: Caja }>(res, "Error al abrir la caja");
  return json.data;
};

export const cerrarCaja = async (
  id: number,
  data: { efectivo_fisico: number; notas: string | null }
): Promise<Caja> => {
  const res = await fetch(`${API_URL}/${id}/cerrar`, {
    method: "POST",
    headers: JSON_HEADERS,
    body: JSON.stringify(data),
  });
  const json = await parsear<{ data: Caja }>(res, "Error al cerrar la caja");
  return json.data;
};
