import { useEffect, useMemo, useState } from "react";
import { MainLayout } from "@/components/layout/MainLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { inventoryService } from "@/services/inventoryService";
import { toast } from "sonner";

import { fetchRevisiones, createRevision } from "@/services/revisionInventarioApi";
import type { Revision } from "@/services/revisionInventarioApi";

const MESES = ["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"];
// Fecha de hoy en hora local (toISOString usa UTC y de noche en Colombia daría el día siguiente)
const hoyLocal = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().split("T")[0]; };
const round2 = (n: number) => Math.round(n * 100) / 100;

const RevisionInventarioPage = () => {
  const [productos, setProductos] = useState(inventoryService.getProductos().filter(p => p.activo));
  const now = new Date();
  const [mes, setMes] = useState(now.getMonth() + 1);
  const [anio, setAnio] = useState(now.getFullYear());
  const [fisicos, setFisicos] = useState<Record<string, string>>({});
  const [revisiones, setRevisiones] = useState<Revision[]>([]);
  const [guardando, setGuardando] = useState(false);
  const [verId, setVerId] = useState<string | null>(null);

  useEffect(() => { const off = inventoryService.subscribe(() => setProductos(inventoryService.getProductos().filter(p => p.activo))); return () => { off(); }; }, []);

  useEffect(() => {
    fetchRevisiones().then(setRevisiones).catch(() => toast.error("No se pudieron cargar las revisiones"));
  }, []);

  const filas = useMemo(() => productos.map(p => {
    const v = fisicos[p.id];
    const fisico = v === undefined || v === "" ? null : Number(v);
    return { p, fisico, diferencia: fisico === null ? null : round2(fisico - p.stockActual) };
  }), [productos, fisicos]);

  const guardar = async () => {
    if (!Number.isInteger(anio) || anio < 2000 || anio > 2100) { toast.error("Ingresa un año válido"); return; }
    if (filas.some(f => f.fisico === null)) { toast.error("Ingresa la existencia física de todos los productos"); return; }
    if (filas.some(f => Number.isNaN(f.fisico!) || f.fisico! < 0)) { toast.error("Las existencias físicas no pueden ser negativas"); return; }

    setGuardando(true);
    try {
      const nueva = await createRevision({
        mes, anio, fecha: hoyLocal(),
        items: filas.map(f => ({ productoId: Number(f.p.id), fisico: f.fisico!, sistema: f.p.stockActual })),
      });
      setRevisiones(r => [nueva, ...r]);
      setFisicos({});
      toast.success(`Inventario, mes ${mes} del ${anio} guardado`);
    } catch (e: any) {
      console.error(e);
      toast.error(e?.message ?? "No se pudo guardar la revisión");
    } finally {
      setGuardando(false);
    }
  };

  const ver = revisiones.find(r => r.id === verId);
  const difClass = (d: number | null) => d === null ? "text-muted-foreground" : d === 0 ? "" : d > 0 ? "text-green-600 font-semibold" : "text-destructive font-semibold";

  return (
    <MainLayout>
      <div className="space-y-6">
        <h1 className="text-2xl font-bold">Revisión Periódica de Existencias</h1>
        <Card>
          <CardHeader><CardTitle>Nuevo conteo</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap items-end gap-4">
              <div className="space-y-1"><Label>Mes</Label>
                <Select value={String(mes)} onValueChange={v => setMes(Number(v))}>
                  <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
                  <SelectContent>{MESES.map((m, i) => <SelectItem key={m} value={String(i + 1)}>{m}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1"><Label htmlFor="anio">Año</Label>
                <Input id="anio" type="number" className="w-28" value={anio} onChange={e => setAnio(Number(e.target.value))} />
              </div>
              <p className="text-sm text-muted-foreground">Inventario, mes {mes} del {anio}</p>
            </div>
            <Table>
              <TableHeader><TableRow>
                <TableHead>Código</TableHead><TableHead>Producto</TableHead><TableHead>Existencia física</TableHead>
                <TableHead className="text-right">Sistema</TableHead><TableHead className="text-right">Diferencia</TableHead>
              </TableRow></TableHeader>
              <TableBody>{filas.map(({ p, diferencia }) => (
                <TableRow key={p.id}>
                  <TableCell>{p.codigo}</TableCell><TableCell>{p.nombre}</TableCell>
                  <TableCell><Input type="number" min="0" step="any" className="w-32" aria-label={`Físico ${p.nombre}`}
                    value={fisicos[p.id] ?? ""} onChange={e => setFisicos(s => ({ ...s, [p.id]: e.target.value }))} /></TableCell>
                  <TableCell className="text-right">{p.stockActual} {p.unidadMedida}</TableCell>
                  <TableCell className={`text-right ${difClass(diferencia)}`}>{diferencia === null ? "—" : diferencia > 0 ? `+${diferencia}` : diferencia}</TableCell>
                </TableRow>))}
              </TableBody>
            </Table>
            <div className="flex justify-end"><Button onClick={guardar} disabled={guardando}>{guardando ? "Guardando..." : "Guardar revisión"}</Button></div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Revisiones guardadas</CardTitle></CardHeader>
          <CardContent>
            {revisiones.length === 0 ? <p className="text-sm text-muted-foreground">Aún no hay revisiones.</p> : (
              <Table>
                <TableHeader><TableRow><TableHead>Periodo</TableHead><TableHead>Fecha de registro</TableHead><TableHead>Productos con diferencia</TableHead><TableHead /></TableRow></TableHeader>
                <TableBody>{revisiones.map(r => (
                  <TableRow key={r.id}>
                    <TableCell>Inventario, mes {r.mes} del {r.anio}</TableCell><TableCell>{r.fecha}</TableCell>
                    <TableCell>{r.items.filter(i => i.diferencia !== 0).length}</TableCell>
                    <TableCell className="text-right"><Button variant="outline" size="sm" onClick={() => setVerId(verId === r.id ? null : r.id)}>{verId === r.id ? "Ocultar" : "Ver"}</Button></TableCell>
                  </TableRow>))}
                </TableBody>
              </Table>)}
            {ver && (
              <Table className="mt-4">
                <TableHeader><TableRow><TableHead>Código</TableHead><TableHead>Producto</TableHead><TableHead className="text-right">Físico</TableHead><TableHead className="text-right">Sistema</TableHead><TableHead className="text-right">Diferencia</TableHead></TableRow></TableHeader>
                <TableBody>{ver.items.map(i => (
                  <TableRow key={i.productoId}><TableCell>{i.codigo}</TableCell><TableCell>{i.nombre}</TableCell>
                    <TableCell className="text-right">{i.fisico}</TableCell><TableCell className="text-right">{i.sistema}</TableCell>
                    <TableCell className={`text-right ${difClass(i.diferencia)}`}>{i.diferencia > 0 ? `+${i.diferencia}` : i.diferencia}</TableCell></TableRow>))}
                </TableBody>
              </Table>)}
          </CardContent>
        </Card>
      </div>
    </MainLayout>
  );
};
export default RevisionInventarioPage;
