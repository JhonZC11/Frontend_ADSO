// src/services/revisionInventarioApi.ts

const API_URL = "http://127.0.0.1:8000/api/revisiones-inventario";

export interface RevisionItem {
  productoId: string;
  codigo: string;
  nombre: string;
  unidad: string;
  fisico: number;
  sistema: number;
  diferencia: number;
}

export interface Revision {
  id: string;
  mes: number;
  anio: number;
  fecha: string; // "YYYY-MM-DD"
  items: RevisionItem[];
}

export interface CrearRevisionDTO {
  mes: number;
  anio: number;
  fecha: string;
  items: { productoId: number; fisico: number; sistema: number }[];
}

export const fetchRevisiones = async (): Promise<Revision[]> => {
  const res = await fetch(API_URL, { headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error("Error al obtener las revisiones");
  return res.json();
};

export const createRevision = async (data: CrearRevisionDTO): Promise<Revision> => {
  const res = await fetch(API_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(data),
  });

  if (!res.ok) {
    const error = await res.json().catch(() => null); // Laravel devuelve { message, errors }
    throw error ?? new Error("Error al guardar la revisión");
  }

  const json = await res.json();
  return json.data;
};
