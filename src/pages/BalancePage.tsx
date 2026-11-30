import { useEffect, useMemo, useState } from "react";
import { format } from "date-fns";
import { Check, ChevronLeft, ChevronRight, ChevronsUpDown, Scale, ShoppingCart, Users, Wallet, RotateCcw } from "lucide-react";
import { MainLayout } from "@/components/layout/MainLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { initialOperarios } from "@/data/mockData";
import { calculateBalance } from "@/lib/balance";
import { fetchDatosBalance } from "@/services/balanceApi";
import type { DatosBalance } from "@/services/balanceApi";

const currency = (value: number) => new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 2 }).format(value);
const dateLabel = (value?: string | null) => (value ?? "").slice(0, 10).split("-").reverse().join("/");
const operatorName = (id: string | number) => {
  const operator = initialOperarios.find(o => String(o.id) === String(id));
  return operator ? `${operator.nombre} ${operator.apellidos}` : "Operario no disponible";
};

// Cantidad de registros por página en cada tabla
const REGISTROS_POR_PAGINA = 10;

// Devuelve solo los registros de la página pedida (si la página se pasa del total, usa la última)
function paginar<T>(lista: T[], pagina: number) {
  const totalPaginas = Math.max(1, Math.ceil(lista.length / REGISTROS_POR_PAGINA));
  const actual = Math.min(Math.max(pagina, 1), totalPaginas);
  const inicio = (actual - 1) * REGISTROS_POR_PAGINA;
  return { items: lista.slice(inicio, inicio + REGISTROS_POR_PAGINA), actual, totalPaginas, total: lista.length };
}

interface PaginacionProps {
  pagina: number;
  totalPaginas: number;
  total: number;
  onCambiarPagina: (pagina: number) => void;
}

const Paginacion = ({ pagina, totalPaginas, total, onCambiarPagina }: PaginacionProps) => {
  if (total <= REGISTROS_POR_PAGINA) return null;

  const desde = (pagina - 1) * REGISTROS_POR_PAGINA + 1;
  const hasta = Math.min(pagina * REGISTROS_POR_PAGINA, total);

  return (
    <div className="flex flex-col items-center justify-between gap-3 pt-4 sm:flex-row">
      <p className="text-sm text-muted-foreground">Mostrando {desde}–{hasta} de {total}</p>
      <div className="flex items-center gap-2">
        <Button variant="outline" size="sm" onClick={() => onCambiarPagina(pagina - 1)} disabled={pagina <= 1}>
          <ChevronLeft className="mr-1 h-4 w-4" />Anterior
        </Button>
        <span className="px-2 text-sm font-medium">Página {pagina} de {totalPaginas}</span>
        <Button variant="outline" size="sm" onClick={() => onCambiarPagina(pagina + 1)} disabled={pagina >= totalPaginas}>
          Siguiente<ChevronRight className="ml-1 h-4 w-4" />
        </Button>
      </div>
    </div>
  );
};

export default function BalancePage() {
  const today = format(new Date(), "yyyy-MM-dd");
  const [fechaInicio, setFechaInicio] = useState(today);
  const [fechaFin, setFechaFin] = useState(today);
  const [operarioId, setOperarioId] = useState("");
  const [open, setOpen] = useState(false);

  const [paginaGastos, setPaginaGastos] = useState(1);
  const [paginaProduccion, setPaginaProduccion] = useState(1);
  const [paginaVentas, setPaginaVentas] = useState(1);

  const [datos, setDatos] = useState<DatosBalance | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(false);

  const cargar = async () => {
    setCargando(true);
    setError(false);
    try {
      setDatos(await fetchDatosBalance());
    } catch (e) {
      console.error(e);
      setError(true);
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargar();
  }, []);

  // Al cambiar cualquier filtro se vuelve a la primera página de cada tabla
  useEffect(() => {
    setPaginaGastos(1);
    setPaginaProduccion(1);
    setPaginaVentas(1);
  }, [fechaInicio, fechaFin, operarioId]);

  const balance = useMemo(
    () => calculateBalance(datos?.movimientos ?? [], datos?.procesos ?? [], datos?.ventas ?? [], { fechaInicio, fechaFin, operarioId }),
    [datos, fechaInicio, fechaFin, operarioId]
  );

  const gastos = paginar(balance.transacciones, paginaGastos);
  const producciones = paginar(balance.producciones, paginaProduccion);
  const ventasPagina = paginar(balance.ventasPeriodo, paginaVentas);

  const nombreProducto = (id: string | number) =>
    datos?.productos.find(p => String(p.id) === String(id))?.nombre ?? "Producto no disponible";

  const metrics = [
    { title: "Ventas", value: balance.ingresos, icon: Wallet },
    { title: "Compras", value: balance.compras, icon: ShoppingCart },
    { title: "Otros gastos", value: balance.otrosGastos, icon: Wallet },
    { title: "Mano de obra", value: balance.manoObra, icon: Users },
  ];

  return (
    <MainLayout>
      <div className="min-w-0 space-y-6">
        <div className="flex items-center gap-3">
          <Scale className="h-7 w-7 shrink-0 text-primary-foreground" />
          <h2 className="text-2xl font-bold text-foreground">Análisis de balance</h2>
        </div>

        <section className="border-y border-border py-5" aria-label="Filtros de balance">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_2fr_auto] lg:items-end">
            <div className="space-y-2"><Label htmlFor="balance-inicio">Fecha inicial</Label><Input id="balance-inicio" type="date" value={fechaInicio} onChange={e => setFechaInicio(e.target.value)} /></div>
            <div className="space-y-2"><Label htmlFor="balance-fin">Fecha final</Label><Input id="balance-fin" type="date" value={fechaFin} onChange={e => setFechaFin(e.target.value)} /></div>
            <div className="min-w-0 space-y-2">
              <Label htmlFor="balance-operario">Operario · mano de obra</Label>
              <Popover open={open} onOpenChange={setOpen}>
                <PopoverTrigger asChild><Button id="balance-operario" variant="outline" role="combobox" aria-expanded={open} className="w-full justify-between gap-2 font-normal"><span className="truncate">{operarioId ? operatorName(operarioId) : "Todos los operarios"}</span><ChevronsUpDown className="h-4 w-4 shrink-0" /></Button></PopoverTrigger>
                <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" align="start">
                  <Command><CommandInput placeholder="Buscar nombre o identificación…" /><CommandList><CommandEmpty>No hay coincidencias.</CommandEmpty><CommandGroup>
                    <CommandItem value="Todos los operarios" onSelect={() => { setOperarioId(""); setOpen(false); }}>Todos los operarios</CommandItem>
                    {initialOperarios.map(o => <CommandItem key={o.id} value={`${o.nombre} ${o.apellidos} ${o.identificacion}`} onSelect={() => { setOperarioId(String(o.id)); setOpen(false); }}><Check className={`mr-2 h-4 w-4 shrink-0 ${operarioId === String(o.id) ? "opacity-100" : "opacity-0"}`} /><span>{o.nombre} {o.apellidos}<span className="block text-xs text-muted-foreground">{o.identificacion}</span></span></CommandItem>)}
                  </CommandGroup></CommandList></Command>
                </PopoverContent>
              </Popover>
            </div>
            <Button variant="outline" size="icon" aria-label="Restablecer filtros" title="Restablecer filtros" onClick={() => { setFechaInicio(today); setFechaFin(today); setOperarioId(""); }}><RotateCcw className="h-4 w-4" /></Button>
          </div>
          {!balance.validRange && <p role="alert" className="mt-3 text-sm text-destructive">La fecha inicial no puede ser posterior a la fecha final.</p>}
          {cargando && <p className="mt-3 text-sm text-muted-foreground">Cargando datos...</p>}
          {error && (
            <div role="alert" className="mt-3 flex items-center gap-3 text-sm text-destructive">
              <span>No se pudieron cargar los datos del balance.</span>
              <Button variant="outline" size="sm" onClick={cargar}>Reintentar</Button>
            </div>
          )}
        </section>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {metrics.map(metric => <Card key={metric.title}><CardContent className="pt-5"><div className="flex items-center justify-between gap-2 text-muted-foreground"><span className="text-sm font-medium">{metric.title}</span><metric.icon className="h-4 w-4" /></div><p className="mt-3 break-words text-2xl font-bold tabular-nums">{currency(metric.value)}</p></CardContent></Card>)}
        </div>

        <section className="border-y border-border bg-primary/10 px-4 py-6" aria-label="Resultado del balance">
          <div className="flex flex-wrap items-end justify-between gap-5">
            <div><h3 className="text-sm font-medium text-muted-foreground">Diferencia del período{operarioId ? " · mano de obra seleccionada" : ""}</h3><p data-testid="balance-diferencia" className={`mt-2 break-words text-3xl font-bold tabular-nums ${balance.diferencia < 0 ? "text-destructive" : "text-foreground"}`}>{currency(balance.diferencia)}</p><p className="mt-1 text-sm font-medium">{balance.diferencia > 0 ? "Saldo positivo" : balance.diferencia < 0 ? "Saldo negativo" : "Sin diferencia"}</p></div>
            <dl className="space-y-2 text-sm"><div className="flex justify-between gap-6"><dt>Total ventas</dt><dd className="font-medium tabular-nums">{currency(balance.ingresos)}</dd></div><div className="flex justify-between gap-6"><dt>Total gastos</dt><dd className="font-medium tabular-nums">− {currency(balance.gastos)}</dd></div></dl>
          </div>
        </section>

        <Tabs defaultValue="gastos">
          <TabsList className="flex h-auto w-full flex-wrap justify-start sm:w-auto"><TabsTrigger value="gastos">Compras y gastos ({balance.transacciones.length})</TabsTrigger><TabsTrigger value="produccion">Mano de obra ({balance.producciones.length})</TabsTrigger><TabsTrigger value="ventas">Ventas ({balance.ventasPeriodo.length})</TabsTrigger></TabsList>

          <TabsContent value="gastos"><Table><TableHeader><TableRow><TableHead>Fecha</TableHead><TableHead>Documento</TableHead><TableHead>Concepto / proveedor</TableHead><TableHead>Producto y cantidad</TableHead><TableHead className="text-right">Valor</TableHead></TableRow></TableHeader><TableBody>
            {balance.transacciones.length === 0 && <TableRow><TableCell colSpan={5} className="h-24 text-center text-muted-foreground">No hay compras ni gastos registrados en este período.</TableCell></TableRow>}
            {gastos.items.map(m => <TableRow key={m.id}>
              <TableCell className="whitespace-nowrap">{dateLabel(m.fecha_actual)}</TableCell>
              <TableCell>{m.documento || "-"}</TableCell>
              <TableCell>{m.motivo === "EAC" ? "Compra" : m.motivo}<span className="block text-xs text-muted-foreground">{m.nombre_proveedor}</span></TableCell>
              <TableCell>{m.descripcion_item || m.productoId} · {m.cantidad}</TableCell>
              <TableCell className="text-right tabular-nums">{currency(Number(m.valor_total) || 0)}</TableCell>
            </TableRow>)}
          </TableBody></Table>
            <Paginacion pagina={gastos.actual} totalPaginas={gastos.totalPaginas} total={gastos.total} onCambiarPagina={setPaginaGastos} />
          </TabsContent>

          <TabsContent value="produccion"><Table><TableHeader><TableRow><TableHead>Fecha</TableHead><TableHead>Operario</TableHead><TableHead>Producto procesado</TableHead><TableHead className="text-right">Kg entrada</TableHead><TableHead className="text-right">Mano de obra</TableHead></TableRow></TableHeader><TableBody>
            {balance.producciones.length === 0 && <TableRow><TableCell colSpan={5} className="h-24 text-center text-muted-foreground">No hay producciones para los filtros seleccionados.</TableCell></TableRow>}
            {producciones.items.map(p => <TableRow key={p.id}>
              <TableCell className="whitespace-nowrap">{dateLabel(p.fecha_proceso)}</TableCell>
              <TableCell>{operatorName(p.identificacion_operario)}</TableCell>
              <TableCell>{nombreProducto(p.producto_procesar)}</TableCell>
              <TableCell className="text-right">{p.kg_procesar}</TableCell>
              <TableCell className="text-right tabular-nums">{currency(Number(p.costo_total_proceso) || 0)}</TableCell>
            </TableRow>)}
          </TableBody></Table>
            <Paginacion pagina={producciones.actual} totalPaginas={producciones.totalPaginas} total={producciones.total} onCambiarPagina={setPaginaProduccion} />
          </TabsContent>

          <TabsContent value="ventas"><Table><TableHeader><TableRow><TableHead>Fecha</TableHead><TableHead>Venta</TableHead><TableHead>Cliente</TableHead><TableHead>Producto y cantidad</TableHead><TableHead className="text-right">Valor neto</TableHead></TableRow></TableHeader><TableBody>
            {balance.ventasPeriodo.length === 0 && <TableRow><TableCell colSpan={5} className="h-24 text-center text-muted-foreground">No hay ventas registradas en este período.</TableCell></TableRow>}
            {ventasPagina.items.map(v => <TableRow key={v.id}>
              <TableCell className="whitespace-nowrap">{dateLabel(v.fecha)}</TableCell>
              <TableCell>{v.numero_venta}</TableCell>
              <TableCell>{v.cliente}</TableCell>
              <TableCell>{v.producto_codigo} · {v.cantidad}</TableCell>
              <TableCell className="text-right tabular-nums">{currency(Number(v.total) || 0)}</TableCell>
            </TableRow>)}
          </TableBody></Table>
            <Paginacion pagina={ventasPagina.actual} totalPaginas={ventasPagina.totalPaginas} total={ventasPagina.total} onCambiarPagina={setPaginaVentas} />
          </TabsContent>
        </Tabs>
      </div>
    </MainLayout>
  );
}
