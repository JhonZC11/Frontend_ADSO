import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Wallet, Lock, History } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import { fetchEstadoCaja, fetchCajas, abrirCaja, cerrarCaja } from "@/services/cajaApi";
import type { Caja } from "@/services/cajaApi";

const money = (n: number) => `$${n.toLocaleString("es-CO")}`;
const fmtFecha = (f: string) => f.split("-").reverse().join("/");
const redondear = (n: number) => Math.round(n * 100) / 100;

// Diferencia con palabras (no solo color)
const Diferencia = ({ valor }: { valor: number | null }) => {
  if (valor === null) return <span className="text-muted-foreground">—</span>;
  if (valor === 0) {
    return (
      <Badge variant="outline" className="bg-primary/10 text-primary border-primary/30">
        Cuadra
      </Badge>
    );
  }
  return valor < 0 ? (
    <span className="text-destructive font-semibold">Faltante {money(Math.abs(valor))}</span>
  ) : (
    <span className="text-blue-700 font-semibold">Sobrante {money(valor)}</span>
  );
};

const Metrica = ({ titulo, children }: { titulo: string; children: React.ReactNode }) => (
  <div>
    <p className="text-xs text-muted-foreground">{titulo}</p>
    <p className="text-base font-bold text-foreground">{children}</p>
  </div>
);

// `version` cambia cuando se registra una venta (ej. ventas.length) para refrescar los totales
export function CajaPanel({ version = 0 }: { version?: number }) {
  const hoy = format(new Date(), "yyyy-MM-dd");

  const [abierta, setAbierta] = useState<Caja | null>(null);
  const [turnosHoy, setTurnosHoy] = useState<Caja[]>([]);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState(false);
  const [guardando, setGuardando] = useState(false);

  // Abrir
  const [abrirOpen, setAbrirOpen] = useState(false);
  const [base, setBase] = useState("");

  // Cerrar
  const [cerrarOpen, setCerrarOpen] = useState(false);
  const [fisico, setFisico] = useState("");
  const [notasCierre, setNotasCierre] = useState("");

  // Historial
  const [historialOpen, setHistorialOpen] = useState(false);
  const [cajas, setCajas] = useState<Caja[]>([]);

  const cargar = async () => {
    try {
      const estado = await fetchEstadoCaja(format(new Date(), "yyyy-MM-dd"));
      setAbierta(estado.abierta);
      setTurnosHoy(estado.turnos_hoy);
      setErrorCarga(false);
    } catch (e) {
      console.error(e);
      setErrorCarga(true);
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargar();
  }, [version]);

  const ultimoCerradoHoy = turnosHoy.length > 0 ? turnosHoy[turnosHoy.length - 1] : null;
  const mostrada = abierta ?? ultimoCerradoHoy;            // la caja cuyos números se muestran
  const proximoTurno = turnosHoy.length + 1;
  const abiertaDeOtroDia = !!abierta && abierta.fecha !== hoy;

  const handleAbrir = async () => {
    const valor = Number(base);
    if (base.trim() === "" || Number.isNaN(valor) || valor < 0) {
      toast.error("Ingrese una base de cambio válida (0 o más)");
      return;
    }
    setGuardando(true);
    try {
      await abrirCaja({ fecha: hoy, base_inicial: valor });
      await cargar();
      setAbrirOpen(false);
      setBase("");
      toast.success("Caja abierta");
    } catch (e: any) {
      toast.error(e?.message ?? "No se pudo abrir la caja");
    } finally {
      setGuardando(false);
    }
  };

  const handleCerrar = async () => {
    if (!abierta) return;
    const valor = Number(fisico);
    if (fisico.trim() === "" || Number.isNaN(valor) || valor < 0) {
      toast.error("Ingrese el efectivo contado (0 o más)");
      return;
    }
    setGuardando(true);
    try {
      const cerrada = await cerrarCaja(abierta.id, {
        efectivo_fisico: valor,
        notas: notasCierre.trim() || null,
      });
      await cargar();
      setCerrarOpen(false);
      setFisico("");
      setNotasCierre("");
      toast.success(
        cerrada.diferencia === 0
          ? `Turno ${cerrada.turno} cerrado: cuadra perfecto`
          : `Turno ${cerrada.turno} cerrado: revise la diferencia`
      );
    } catch (e: any) {
      toast.error(e?.message ?? "No se pudo cerrar la caja");
    } finally {
      setGuardando(false);
    }
  };

  const abrirHistorial = async () => {
    setHistorialOpen(true);
    try {
      setCajas(await fetchCajas());
    } catch (e) {
      console.error(e);
      toast.error("No se pudo cargar el historial de cajas");
    }
  };

  // Diferencia en vivo dentro del diálogo de cierre
  const fisicoNum = fisico.trim() === "" ? null : Number(fisico);
  const diferenciaEnVivo =
    abierta && fisicoNum !== null && !Number.isNaN(fisicoNum)
      ? redondear(fisicoNum - abierta.esperado)
      : null;

  const textoEstado = cargando
    ? "Consultando..."
    : errorCarga
    ? "No se pudo consultar la caja"
    : abierta
    ? abiertaDeOtroDia
      ? `Turno ${abierta.turno} abierto desde el ${fmtFecha(abierta.fecha)}: ciérrelo para poder abrir uno nuevo`
      : `Turno ${abierta.turno} abierto`
    : ultimoCerradoHoy
    ? `Turno ${ultimoCerradoHoy.turno} cerrado. Puede abrir el turno ${proximoTurno}`
    : "Aún no se ha abierto la caja de hoy";

  return (
    <>
      <Card>
        <CardContent className="pt-4 pb-4">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <Wallet className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="font-semibold text-foreground">Caja del día {fmtFecha(hoy)}</p>
                <p className={`text-sm ${abiertaDeOtroDia ? "text-destructive" : "text-muted-foreground"}`}>
                  {textoEstado}
                </p>
              </div>
            </div>

            {mostrada && (
              <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                <Metrica titulo={`Base (turno ${mostrada.turno})`}>{money(mostrada.base_inicial)}</Metrica>
                <Metrica titulo={`Ventas (${mostrada.num_ventas})`}>{money(mostrada.total_ventas)}</Metrica>
                <Metrica titulo="Esperado en caja">{money(mostrada.esperado)}</Metrica>
                {mostrada.estado === "cerrada" && (
                  <>
                    <Metrica titulo="Contado">{money(mostrada.efectivo_fisico ?? 0)}</Metrica>
                    <Metrica titulo="Diferencia">
                      <Diferencia valor={mostrada.diferencia} />
                    </Metrica>
                  </>
                )}
              </div>
            )}

            <div className="flex gap-2">
              {errorCarga && (
                <Button variant="outline" onClick={cargar}>
                  Reintentar
                </Button>
              )}
              {!cargando && !errorCarga && !abierta && (
                <Button onClick={() => setAbrirOpen(true)}>
                  <Wallet className="h-4 w-4 mr-2" />
                  {turnosHoy.length > 0 ? `Abrir turno ${proximoTurno}` : "Abrir caja"}
                </Button>
              )}
              {abierta && (
                <Button onClick={() => setCerrarOpen(true)}>
                  <Lock className="h-4 w-4 mr-2" />
                  Cerrar caja
                </Button>
              )}
              <Button variant="outline" onClick={abrirHistorial}>
                <History className="h-4 w-4 mr-2" />
                Cierres
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Abrir caja */}
      <Dialog open={abrirOpen} onOpenChange={setAbrirOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Abrir caja · turno {proximoTurno} del {fmtFecha(hoy)}
            </DialogTitle>
            <DialogDescription>
              Ingrese el dinero con que inicia este turno (base de cambio).
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="base-caja">Base de cambio ($)</Label>
            <Input
              id="base-caja"
              type="number"
              inputMode="decimal"
              min={0}
              step="any"
              placeholder="0"
              value={base}
              onChange={(e) => setBase(e.target.value)}
              className="h-12 text-lg"
              autoFocus
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAbrirOpen(false)} disabled={guardando}>
              Cancelar
            </Button>
            <Button onClick={handleAbrir} disabled={guardando}>
              {guardando ? "Abriendo..." : "Abrir caja"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Cerrar caja (cuadre) */}
      <Dialog open={cerrarOpen} onOpenChange={setCerrarOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cerrar caja · turno {abierta?.turno} y hacer cuadre</DialogTitle>
            <DialogDescription>
              Cuente el efectivo que hay en caja e ingréselo para compararlo con lo esperado.
            </DialogDescription>
          </DialogHeader>

          {abierta && (
            <div className="space-y-4">
              <div className="rounded-lg border p-3 space-y-1 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Base de cambio</span>
                  <span>{money(abierta.base_inicial)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Ventas del turno ({abierta.num_ventas})</span>
                  <span>{money(abierta.total_ventas)}</span>
                </div>
                <div className="flex justify-between font-bold border-t pt-1">
                  <span>Esperado en caja</span>
                  <span>{money(abierta.esperado)}</span>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="fisico-caja">Efectivo contado ($)</Label>
                <Input
                  id="fisico-caja"
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="any"
                  placeholder="0"
                  value={fisico}
                  onChange={(e) => setFisico(e.target.value)}
                  className="h-12 text-lg"
                  autoFocus
                />
              </div>

              <div className="flex items-center justify-between rounded-lg bg-accent p-3">
                <span className="text-sm font-medium">Diferencia</span>
                <span className="text-lg">
                  <Diferencia valor={diferenciaEnVivo} />
                </span>
              </div>

              <div className="space-y-2">
                <Label htmlFor="notas-caja">Notas (opcional)</Label>
                <Textarea
                  id="notas-caja"
                  rows={2}
                  placeholder="Ej: faltante por devolución de cambio..."
                  value={notasCierre}
                  onChange={(e) => setNotasCierre(e.target.value)}
                />
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setCerrarOpen(false)} disabled={guardando}>
              Cancelar
            </Button>
            <Button onClick={handleCerrar} disabled={guardando}>
              {guardando ? "Cerrando..." : "Confirmar cierre"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Historial de cierres */}
      <Dialog open={historialOpen} onOpenChange={setHistorialOpen}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>Historial de cajas</DialogTitle>
          </DialogHeader>
          <div className="overflow-auto max-h-[55vh]">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Fecha</TableHead>
                  <TableHead>Turno</TableHead>
                  <TableHead className="text-right">Base</TableHead>
                  <TableHead className="text-right">Ventas</TableHead>
                  <TableHead className="text-right">Esperado</TableHead>
                  <TableHead className="text-right">Contado</TableHead>
                  <TableHead>Diferencia</TableHead>
                  <TableHead>Estado</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {cajas.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                      Aún no hay cajas registradas
                    </TableCell>
                  </TableRow>
                ) : (
                  cajas.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell className="font-medium">{fmtFecha(c.fecha)}</TableCell>
                      <TableCell>{c.turno}</TableCell>
                      <TableCell className="text-right">{money(c.base_inicial)}</TableCell>
                      <TableCell className="text-right">{money(c.total_ventas)}</TableCell>
                      <TableCell className="text-right">{money(c.esperado)}</TableCell>
                      <TableCell className="text-right">
                        {c.efectivo_fisico === null ? "—" : money(c.efectivo_fisico)}
                      </TableCell>
                      <TableCell>
                        <Diferencia valor={c.diferencia} />
                      </TableCell>
                      <TableCell>
                        <Badge variant={c.estado === "abierta" ? "secondary" : "outline"}>
                          {c.estado === "abierta" ? "Abierta" : "Cerrada"}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setHistorialOpen(false)}>
              Cerrar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export default CajaPanel;
