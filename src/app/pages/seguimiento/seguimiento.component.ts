import { CommonModule } from '@angular/common';
import { Component, DestroyRef, ElementRef, ViewChild, computed, inject, signal } from '@angular/core';
import { CdkDragDrop, CdkDragSortEvent, CdkDragStart, DragDropModule, moveItemInArray } from '@angular/cdk/drag-drop';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { DatePickerModule } from 'primeng/datepicker';
import { DialogModule } from 'primeng/dialog';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { Menu, MenuModule } from 'primeng/menu';
import { MenuItem, MessageService } from 'primeng/api';
import { SelectModule } from 'primeng/select';
import { SelectButtonModule } from 'primeng/selectbutton';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { ToastModule } from 'primeng/toast';
import { TextareaModule } from 'primeng/textarea';
import { TooltipModule } from 'primeng/tooltip';
import { FormularioCatalogosService } from '../formulario/services/formulario-catalogos.service';
import { CatalogoOpcion } from '../formulario/models/formulario.model';
import { BatasEncajeService } from '../batas-encaje/services/batas-encaje.service';
import { BataEncaje, BataEncajeCambios, BataEncajeEditResponse, EstatusEncaje } from '../batas-encaje/models/bata-encaje.model';
import { Pedido, PedidoAdicional, PedidoEstatus } from '../pedidos/models/pedido.model';
import { PedidosService } from '../pedidos/services/pedidos.service';
import { getApiErrorMessage } from '../../core/api/api-error';
import { getUrgenciaEvento } from '../pedidos/utils/evento-urgencia';
import { PedidoDocumentoTipo } from '../pedidos/utils/pedido-documento';
import { construirPaginasProduccion } from '../pedidos/utils/produccion-pdf-pagination';
import { PedidoAdicionalFormComponent } from '../pedidos/components/pedido-adicional-form.component';
import { PedidoDocumentoPreviewComponent } from '../pedidos/components/pedido-documento-preview.component';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';

type VistaActiva = 'pedidos' | 'batas';
type TablaId = VistaActiva;
type Densidad = 'comoda' | 'normal' | 'compacta';

interface TableColumnConfig {
    id: string;
    field: string;
    header: string;
    visible: boolean;
    order: number;
    required?: boolean;
    width?: string;
}

interface ColumnDragState {
    tabla: TablaId;
    id: string;
    startIndex: number;
    currentIndex: number;
    width: number;
}

const PEDIDOS_DEFAULT: TableColumnConfig[] = [
    { id: 'folio', field: 'folio', header: 'Folio', visible: true, order: 0, required: true },
    { id: 'urgente', field: 'esUrgente', header: 'Urgencia', visible: true, order: 1 },
    { id: 'cliente', field: 'clienteNombre', header: 'Cliente', visible: true, order: 2, required: true },
    { id: 'terminacion', field: 'terminacionContacto', header: 'Terminación', visible: true, order: 3 },
    { id: 'fecha', field: 'fechaEvento', header: 'Fecha del evento', visible: true, order: 4 },
    { id: 'faltan', field: 'fechaEvento', header: 'Faltan', visible: true, order: 5 },
    { id: 'batas', field: 'cantidadBatas', header: 'Batas', visible: true, order: 6 },
    { id: 'complementos', field: 'cantidadComplementos', header: 'Complementos', visible: true, order: 7 },
    { id: 'total', field: 'total', header: 'Total', visible: true, order: 8 },
    { id: 'anticipo', field: 'anticipo', header: 'Anticipo', visible: false, order: 9 },
    { id: 'restante', field: 'restante', header: 'Restante', visible: false, order: 10 },
    { id: 'estatus', field: 'estatus', header: 'Estatus', visible: true, order: 11, required: true },
    { id: 'acciones', field: 'acciones', header: 'Acciones', visible: true, order: 12, required: true }
];

const BATAS_DEFAULT: TableColumnConfig[] = [
    { id: 'pedido', field: 'pedidoFolio', header: 'Pedido', visible: true, order: 0, required: true },
    { id: 'cliente', field: 'clienteNombre', header: 'Cliente', visible: true, order: 1 },
    { id: 'terminacion', field: 'terminacionContacto', header: 'Terminación', visible: true, order: 2 },
    { id: 'tipo', field: 'tipoEncajeId', header: 'Tipo de encaje', visible: true, order: 3 },
    { id: 'talla', field: 'talla', header: 'Talla', visible: true, order: 4 },
    { id: 'estatusBata', field: 'estatusEncaje', header: 'Estatus bata', visible: true, order: 5, required: true },
    { id: 'estatusPedido', field: 'estatusPedidoPrincipal', header: 'Estatus pedido', visible: true, order: 6 },
    { id: 'fecha', field: 'fechaEvento', header: 'Fecha evento', visible: true, order: 7 },
    { id: 'faltan', field: 'fechaEvento', header: 'Faltan', visible: false, order: 8 },
    { id: 'precio', field: 'precioUnitario', header: 'Precio', visible: false, order: 9 },
    { id: 'acciones', field: 'acciones', header: 'Acciones', visible: true, order: 10, required: true }
];

const VISTA_OPTIONS = [{ label: 'Pedidos', value: 'pedidos' as const }, { label: 'Batas de encaje', value: 'batas' as const }];
const DENSIDAD_OPTIONS = [{ label: 'Cómoda', value: 'comoda' as const }, { label: 'Normal', value: 'normal' as const }, { label: 'Compacta', value: 'compacta' as const }];

@Component({
    selector: 'app-seguimiento',
    standalone: true,
    imports: [CommonModule, DatePickerModule, DialogModule, DragDropModule, FormsModule, RouterModule, ButtonModule, InputNumberModule, InputTextModule, MenuModule, SelectModule, SelectButtonModule, TableModule, TagModule, TextareaModule, ToastModule, TooltipModule, PedidoAdicionalFormComponent, PedidoDocumentoPreviewComponent],
    providers: [MessageService],
    templateUrl: './seguimiento.component.html',
    styleUrl: './seguimiento.component.scss'
})
export class SeguimientoComponent {
    private readonly route = inject(ActivatedRoute);
    readonly router = inject(Router);
    private readonly pedidosService = inject(PedidosService);
    private readonly batasService = inject(BatasEncajeService);
    private readonly catalogos = inject(FormularioCatalogosService);
    private readonly messages = inject(MessageService);
    private readonly destroyRef = inject(DestroyRef);
    private readonly storagePrefix = 'blancoBride.seguimiento';

    readonly vistaActiva = signal<VistaActiva>(this.leerVista());
    readonly pedidos = signal<Pedido[]>([]);
    readonly batas = signal<BataEncaje[]>([]);
    readonly pedidosFiltrados = signal<Pedido[]>([]);
    readonly batasFiltradas = signal<BataEncaje[]>([]);
    readonly pedidosColumnas = signal<TableColumnConfig[]>(this.leerColumnas('pedidos', PEDIDOS_DEFAULT));
    readonly batasColumnas = signal<TableColumnConfig[]>(this.leerColumnas('batas', BATAS_DEFAULT));
    readonly pedidosDensidad = signal<Densidad>(this.leerDensidad('pedidos'));
    readonly batasDensidad = signal<Densidad>(this.leerDensidad('batas'));
    readonly columnasAbiertas = signal<TablaId | null>(null);
    readonly vistaOptions = VISTA_OPTIONS;
    readonly densidadOptions = DENSIDAD_OPTIONS;
    readonly cargando = signal(true);
    readonly dragState = signal<ColumnDragState | null>(null);
    readonly resumenPedidos = computed(() => {
        const pedidos = this.pedidosFiltrados();
        return {
            total: pedidos.length,
            enProduccion: pedidos.filter((pedido) => pedido.estatus === 'EN_PRODUCCION').length,
            salieronDeProduccion: pedidos.filter((pedido) => pedido.estatus === 'SALIO_DE_PRODUCCION').length,
            entregados: pedidos.filter((pedido) => pedido.estatus === 'ENTREGADO').length
        };
    });
    readonly resumenBatas = computed(() => {
        const batas = this.batasFiltradas();
        return {
            total: batas.length,
            solicitadas: batas.filter((bata) => bata.estatusEncaje === 'SOLICITADA').length,
            yaLlegaron: batas.filter((bata) => bata.estatusEncaje === 'YA_LLEGO').length,
            listas: batas.filter((bata) => bata.estatusEncaje === 'LISTA').length
        };
    });
    pedidosPrimero = 0;

    busquedaPedidos = '';
    estatusPedidos: PedidoEstatus | '' = '';
    urgenciaPedidos: 'todos' | 'urgentes' | 'normales' = 'todos';
    rangoFechaPedidos: Date[] | null = null;
    tipoClientePedidos = '';
    busquedaBatas = '';
    tipoBata: string | '' = '';
    estatusBata: EstatusEncaje | '' = '';
    tallaBata = '';
    fechaBataFiltro: Date | null = null;
    tiposCliente: Array<{ label: string; value: string }> = [];
    tiposEncaje: Array<{ label: string; value: string }> = [];
    estatusEncaje: Array<{ label: string; value: string }> = [];
    tallas: CatalogoOpcion[] = [];
    estatusPedido: Array<{ label: string; value: string }> = [];
    private estatusLabels: Record<string, string> = {};
    private estatusSeverities: Record<string, 'success' | 'info' | 'warn' | 'danger' | 'secondary' | 'contrast'> = {};
    private draggedColumn: { table: TablaId; id: string } | null = null;
    readonly anchoPreview = signal<number | null>(null);
    pedidoSeleccionado: Pedido | null = null;
    readonly acciones: MenuItem[] = [
        { label: 'Editar pedido', icon: 'pi pi-pencil', command: () => this.editarPedido() },
        { label: 'Duplicar', icon: 'pi pi-copy', command: () => this.avisoMock('Duplicar pedido') },
        { separator: true },
        { label: 'Crear adicional', icon: 'pi pi-plus-circle', command: () => this.abrirAdicional() },
        { label: 'Ver adicionales', icon: 'pi pi-list', visible: false, command: () => this.abrirAdicionales() },
        { separator: true },
        { label: 'PDF para cliente', icon: 'pi pi-file-pdf', command: () => this.abrirDocumento('cliente') },
        { separator: true },
        { label: 'Cambiar estatus', icon: 'pi pi-sync', command: () => this.abrirCambioEstatus() },
    ];
    readonly mostrarDocumento = signal(false);
    readonly mostrarAlcanceDocumento = signal(false);
    readonly mostrarAdicionales = signal(false);
    readonly generandoPdf = signal(false);
    mostrarAdicionalForm = false;
    adicionalEditando?: PedidoAdicional;
    tipoDocumento: PedidoDocumentoTipo = 'cliente';
    alcanceDocumento: 'original' | 'completo' | 'adicionales' = 'original';
    adicionalesSeleccionados: string[] = [];
    mostrarEstatus = false;
    nuevoEstatus: PedidoEstatus = 'EN_PRODUCCION';
    observacionesEstatus = '';
    bataSeleccionada: BataEncaje | null = null;
    nuevoEstatusBata: EstatusEncaje = 'SIN_SOLICITAR';
    guardandoEstatusBata = false;
    bataEditando: BataEncaje | null = null;
    edicionBata: BataEncajeCambios = {};
    fechaEdicionBata: Date | null = null;
    guardandoEdicionBata = false;
    bataDetalle: BataEncaje | null = null;
    private bataOriginalEdicion: BataEncajeCambios = {};
    @ViewChild('actionsMenu') actionsMenu?: Menu;
    @ViewChild(PedidoDocumentoPreviewComponent, { read: ElementRef }) documentoPreview?: ElementRef<HTMLElement>;
    @ViewChild(PedidoDocumentoPreviewComponent) documentoPreviewComponent?: PedidoDocumentoPreviewComponent;

    constructor() {
        this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
            const vista = params.get('vista');
            if (vista === 'pedidos' || vista === 'batas') this.cambiarVista(vista);
        });
        this.catalogos.getEstatusPedido().pipe(takeUntilDestroyed(this.destroyRef)).subscribe((items) => {
            this.estatusPedido = items.map((item) => ({ label: item.nombre, value: item.clave }));
            this.estatusLabels = Object.fromEntries(items.map((item) => [item.clave, item.nombre]));
            this.estatusSeverities = Object.fromEntries(items.map((item) => [item.clave, item.severity ?? 'secondary']));
        });
        this.catalogos.getTiposEncaje().pipe(takeUntilDestroyed(this.destroyRef)).subscribe((items) => (this.tiposEncaje = items.map((item) => ({ label: item.nombre, value: item.id }))));
        this.catalogos.getEstatusBataEncaje().pipe(takeUntilDestroyed(this.destroyRef)).subscribe((items) => {
            this.estatusEncaje = items.map((item) => ({ label: item.nombre, value: this.normalizarEstatusBata(item.clave) }));
        });
        this.catalogos.getTallas().pipe(takeUntilDestroyed(this.destroyRef)).subscribe((items) => (this.tallas = items));
        this.catalogos.getTiposCliente().pipe(takeUntilDestroyed(this.destroyRef)).subscribe((items) => (this.tiposCliente = items.map((item) => ({ label: item.nombre, value: item.clave }))));
        this.cargarDatos();
    }

    cargarDatos(): void {
        this.cargando.set(true);
        this.pedidosService.getPedidos().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
            next: (items) => { this.pedidos.set(items); this.aplicarFiltrosPedidos(); this.cargando.set(false); },
            error: (error: unknown) => { this.messages.add({ severity: 'error', summary: 'No se pudieron cargar los pedidos', detail: getApiErrorMessage(error) }); this.cargando.set(false); }
        });
        this.batasService.getBatasEncaje().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
            next: (items) => { this.batas.set(items); this.aplicarFiltrosBatas(); },
            error: (error: unknown) => this.messages.add({ severity: 'error', summary: 'No se pudieron cargar las batas', detail: getApiErrorMessage(error) })
        });
    }

    cambiarVista(vista: VistaActiva): void {
        this.vistaActiva.set(vista);
        localStorage.setItem(`${this.storagePrefix}.vistaActiva`, vista);
    }
    columnas(tabla: TablaId): TableColumnConfig[] {
        return (tabla === 'pedidos' ? this.pedidosColumnas() : this.batasColumnas()).slice().sort((a, b) => a.order - b.order);
    }
    columnasVisibles(tabla: TablaId): TableColumnConfig[] {
        return this.columnas(tabla).filter((columna) => columna.visible);
    }
    togglePanel(tabla: TablaId): void { this.columnasAbiertas.update((actual) => (actual === tabla ? null : tabla)); }
    toggleColumna(tabla: TablaId, id: string, visible: boolean): void {
        this.actualizarColumnas(tabla, (columnas) => columnas.map((columna) => columna.id === id && !columna.required ? { ...columna, visible } : columna));
    }
    iniciarDrag(tabla: TablaId, id: string): void { this.draggedColumn = { table: tabla, id }; }
    permitirDrop(event: DragEvent): void { event.preventDefault(); }
    soltarColumna(tabla: TablaId, destinoId: string): void {
        if (!this.draggedColumn || this.draggedColumn.table !== tabla || this.draggedColumn.id === destinoId) return;
        const ordenadas = this.columnas(tabla);
        const origen = ordenadas.findIndex((columna) => columna.id === this.draggedColumn?.id);
        const destino = ordenadas.findIndex((columna) => columna.id === destinoId);
        if (origen < 0 || destino < 0) return;
        const [movida] = ordenadas.splice(origen, 1);
        ordenadas.splice(destino, 0, movida);
        this.actualizarColumnas(tabla, () => ordenadas.map((columna, order) => ({ ...columna, order })));
        this.draggedColumn = null;
    }
    soltarHeader(tabla: TablaId, event: CdkDragDrop<TableColumnConfig[]>): void {
        if (event.previousIndex === event.currentIndex) return;
        const visibles = this.columnasVisibles(tabla);
        moveItemInArray(visibles, event.previousIndex, event.currentIndex);
        let indiceVisible = 0;
        const completa = this.columnas(tabla).map((columna) => columna.visible ? visibles[indiceVisible++] : columna);
        this.actualizarColumnas(tabla, () => completa.map((columna, order) => ({ ...columna, order })));
        this.dragState.set(null);
    }
    iniciarDragHeader(event: CdkDragStart<TableColumnConfig>, tabla: TablaId): void {
        const elemento = event.source.element.nativeElement as HTMLElement;
        const visibles = this.columnasVisibles(tabla);
        const id = event.source.data.id;
        const startIndex = visibles.findIndex((columna) => columna.id === id);
        const width = elemento.getBoundingClientRect().width;
        this.anchoPreview.set(width);
        this.dragState.set({ tabla, id, startIndex, currentIndex: startIndex, width });
    }
    actualizarIndiceDrag(tabla: TablaId, event: CdkDragSortEvent<TableColumnConfig[]>): void {
        const actual = this.dragState();
        if (!actual || actual.tabla !== tabla || actual.currentIndex === event.currentIndex) return;
        this.dragState.set({ ...actual, currentIndex: event.currentIndex });
    }
    finalizarDragHeader(): void {
        this.anchoPreview.set(null);
        this.dragState.set(null);
    }
    getColumnDragTransform(tabla: TablaId, id: string): string | null {
        const drag = this.dragState();
        if (!drag || drag.tabla !== tabla || drag.startIndex < 0 || drag.currentIndex < 0) return null;
        const index = this.columnasVisibles(tabla).findIndex((columna) => columna.id === id);
        if (index < 0 || id === drag.id || drag.startIndex === drag.currentIndex) return null;
        if (drag.startIndex < drag.currentIndex && index > drag.startIndex && index <= drag.currentIndex) return `translateX(-${drag.width}px)`;
        if (drag.startIndex > drag.currentIndex && index >= drag.currentIndex && index < drag.startIndex) return `translateX(${drag.width}px)`;
        return null;
    }
    previewItems(tabla: TablaId): Array<Pedido | BataEncaje> {
        const limite = tabla === 'pedidos' ? 8 : 10;
        return (tabla === 'pedidos' ? this.pedidosFiltrados() : this.batasFiltradas()).slice(0, limite);
    }
    previewText(tabla: TablaId, columna: TableColumnConfig, item: Pedido | BataEncaje): string {
        if (tabla === 'pedidos') {
            const pedido = item as Pedido;
            switch (columna.id) {
                case 'folio': return pedido.folio;
                case 'urgente': return pedido.esUrgente ? 'URGENTE' : '—';
                case 'cliente': return pedido.clienteNombre || '—';
                case 'terminacion': return pedido.terminacionContacto || '—';
                case 'fecha': return this.fecha(pedido.fechaEvento);
                case 'faltan': return this.urgencia(pedido).texto;
                case 'batas': return String(pedido.cantidadBatas);
                case 'complementos': return String(pedido.cantidadComplementos);
                case 'total': return this.precio(pedido.total);
                case 'anticipo': return this.precio(pedido.anticipo);
                case 'restante': return this.precio(pedido.restante);
                case 'estatus': return this.formatoEstatus(pedido.estatus);
                case 'acciones': return 'Ver / editar';
            }
        } else {
            const bata = item as BataEncaje;
            switch (columna.id) {
                case 'pedido': return bata.pedidoFolio;
                case 'cliente': return bata.clienteNombre || '—';
                case 'terminacion': return bata.terminacionContacto || '—';
                case 'tipo': return this.etiquetaTipo(bata.tipoEncajeId);
                case 'talla': return bata.talla || '—';
                case 'estatusBata': return this.etiquetaEstatusBata(bata.estatusEncaje);
                case 'estatusPedido': return this.etiquetaPedido(bata.estatusPedidoPrincipal);
                case 'fecha': return this.fechaBata(bata.fechaEvento);
                case 'faltan': return bata.fechaEvento ? 'Pendiente' : '—';
                case 'precio': return this.precio(bata.precioUnitario);
                case 'acciones': return 'Ver';
            }
        }
        return '—';
    }
    previewEsBadge(tabla: TablaId, columna: TableColumnConfig): boolean {
        return tabla === 'pedidos'
            ? ['urgente', 'faltan', 'estatus'].includes(columna.id)
            : ['estatusBata', 'estatusPedido', 'faltan'].includes(columna.id);
    }
    previewSeverity(tabla: TablaId, columna: TableColumnConfig, item: Pedido | BataEncaje): string {
        if (tabla === 'pedidos') {
            const pedido = item as Pedido;
            if (columna.id === 'urgente') return pedido.esUrgente ? 'danger' : 'secondary';
            if (columna.id === 'faltan') return this.urgencia(pedido).severity;
            if (columna.id === 'estatus') return this.severidad(pedido.estatus);
        } else {
            const bata = item as BataEncaje;
            if (columna.id === 'estatusBata') return this.severidadBata(bata.estatusEncaje);
            if (columna.id === 'estatusPedido') return this.severidadPedido(bata.estatusPedidoPrincipal);
        }
        return 'secondary';
    }
    restablecer(tabla: TablaId): void {
        if (tabla === 'pedidos') {
            this.busquedaPedidos = '';
            this.estatusPedidos = '';
            this.urgenciaPedidos = 'todos';
            this.rangoFechaPedidos = null;
            this.tipoClientePedidos = '';
            this.aplicarFiltrosPedidos();
        } else {
            this.fechaBataFiltro = null;
            this.aplicarFiltrosBatas();
        }
        this.actualizarColumnas(tabla, () => this.clonarDefaults(tabla === 'pedidos' ? PEDIDOS_DEFAULT : BATAS_DEFAULT));
        this.actualizarDensidad(tabla, 'normal');
    }
    actualizarDensidad(tabla: TablaId, densidad: Densidad): void {
        if (tabla === 'pedidos') this.pedidosDensidad.set(densidad); else this.batasDensidad.set(densidad);
        localStorage.setItem(`${this.storagePrefix}.${tabla}.densidad`, densidad);
    }
    densidad(tabla: TablaId): Densidad { return tabla === 'pedidos' ? this.pedidosDensidad() : this.batasDensidad(); }
    aplicarFiltrosPedidos(): void {
        const query = this.busquedaPedidos.trim().toLowerCase();
        const [inicio, fin] = this.rangoFechaPedidos ?? [];
        this.pedidosPrimero = 0;
        this.pedidosFiltrados.set(this.pedidos().filter((pedido) => {
            const texto = !query || pedido.folio.toLowerCase().includes(query) || pedido.clienteNombre.toLowerCase().includes(query);
            const estatus = !this.estatusPedidos || pedido.estatus === this.estatusPedidos;
            const urgente = this.urgenciaPedidos === 'todos' || (this.urgenciaPedidos === 'urgentes' ? pedido.esUrgente : !pedido.esUrgente);
            const tipoCliente = !this.tipoClientePedidos || pedido.tipoCliente === this.tipoClientePedidos;
            const fecha = this.calendario(pedido.fechaEvento);
            const coincideFecha = !inicio || (fecha >= this.calendario(inicio) && (!fin || fecha <= this.calendario(fin)));
            return texto && estatus && urgente && tipoCliente && coincideFecha;
        }));
    }
    aplicarFiltrosBatas(): void {
        const query = this.busquedaBatas.trim().toLowerCase();
        const fechaFiltro = this.fechaBataFiltro ? this.calendario(this.fechaBataFiltro) : null;
        this.batasFiltradas.set(this.batas().filter((bata) => {
            const coincideFecha = !fechaFiltro || (!!bata.fechaEvento && this.calendario(bata.fechaEvento) === fechaFiltro);
            return (!query || bata.pedidoFolio.toLowerCase().includes(query) || bata.terminacionContacto.includes(query)) && (!this.tipoBata || bata.tipoEncajeId === this.tipoBata) && (!this.estatusBata || bata.estatusEncaje === this.estatusBata) && (!this.tallaBata || bata.tallaId === this.tallaBata) && coincideFecha;
        }));
    }
    abrirCambioEstatusBata(bata: BataEncaje): void {
        this.bataSeleccionada = bata;
        this.nuevoEstatusBata = this.normalizarEstatusBata(bata.estatusEncaje);
    }
    cerrarCambioEstatusBata(): void {
        if (this.guardandoEstatusBata) return;
        this.bataSeleccionada = null;
    }
    guardarEstatusBata(): void {
        if (!this.bataSeleccionada || this.guardandoEstatusBata) return;
        this.guardandoEstatusBata = true;
        const productoId = this.bataSeleccionada.productoId;
        this.batasService.actualizarEstatusBata(productoId, this.nuevoEstatusBata).subscribe({
            next: (estatus) => {
                const normalizado = this.normalizarEstatusBata(estatus);
                this.batas.update((items) => items.map((item) => item.productoId === productoId ? { ...item, estatusEncaje: normalizado } : item));
                this.aplicarFiltrosBatas();
                this.guardandoEstatusBata = false;
                this.bataSeleccionada = null;
                this.messages.add({ severity: 'success', summary: 'Estatus actualizado', detail: 'La bata de encaje se actualizó correctamente.' });
            },
            error: (error: unknown) => {
                this.guardandoEstatusBata = false;
                this.messages.add({ severity: 'error', summary: 'No se pudo actualizar', detail: getApiErrorMessage(error) });
            }
        });
    }
    abrirEdicionBata(bata: BataEncaje): void {
        this.bataEditando = bata;
        this.edicionBata = {
            terminacionContacto: bata.terminacionContacto,
            fechaEvento: this.fechaApi(bata.fechaEvento),
            tallaId: bata.tallaId ?? undefined,
            precioUnitario: bata.precioUnitario
        };
        this.bataOriginalEdicion = { ...this.edicionBata };
        this.fechaEdicionBata = this.fechaLocal(bata.fechaEvento);
    }
    cerrarEdicionBata(): void {
        if (this.guardandoEdicionBata) return;
        this.bataEditando = null;
        this.edicionBata = {};
        this.bataOriginalEdicion = {};
        this.fechaEdicionBata = null;
    }
    abrirDetalleBata(bata: BataEncaje): void { this.bataDetalle = bata; }
    cerrarDetalleBata(): void { this.bataDetalle = null; }
    guardarEdicionBata(): void {
        if (!this.bataEditando || this.guardandoEdicionBata) return;
        const cambios: BataEncajeCambios = {};
        const terminacion = this.edicionBata.terminacionContacto?.trim();
        if (terminacion !== this.bataOriginalEdicion.terminacionContacto) cambios.terminacionContacto = terminacion ?? '';
        const fecha = this.fechaEdicionBata ? this.fechaApi(this.fechaEdicionBata) : undefined;
        if (fecha && fecha !== this.bataOriginalEdicion.fechaEvento) cambios.fechaEvento = fecha;
        if (this.edicionBata.tallaId !== this.bataOriginalEdicion.tallaId && this.edicionBata.tallaId) cambios.tallaId = this.edicionBata.tallaId;
        if (this.edicionBata.precioUnitario !== this.bataOriginalEdicion.precioUnitario && this.edicionBata.precioUnitario !== undefined && this.edicionBata.precioUnitario >= 0) cambios.precioUnitario = this.edicionBata.precioUnitario;
        if (!Object.keys(cambios).length) { this.cerrarEdicionBata(); return; }
        this.guardandoEdicionBata = true;
        const productoId = this.bataEditando.productoId;
        this.batasService.actualizarDatos(productoId, cambios).subscribe({
            next: (respuesta) => {
                this.actualizarBatasDespuesDeEditar(respuesta);
                this.guardandoEdicionBata = false;
                this.cerrarEdicionBata();
                this.messages.add({ severity: 'success', summary: 'Bata actualizada', detail: 'Los cambios se guardaron correctamente.' });
            },
            error: (error: unknown) => {
                this.guardandoEdicionBata = false;
                this.messages.add({ severity: 'error', summary: 'No se pudo actualizar la bata', detail: getApiErrorMessage(error) });
            }
        });
    }
    private actualizarBatasDespuesDeEditar(respuesta: BataEncajeEditResponse): void {
        this.batas.update((items) => items.map((item) => {
            const mismoPedido = item.pedidoId === respuesta.pedidoId;
            const mismaPieza = item.productoId === respuesta.id;
            return {
                ...item,
                ...(mismoPedido && respuesta.terminacionContacto !== undefined ? { terminacionContacto: respuesta.terminacionContacto } : {}),
                ...(mismoPedido && respuesta.fechaEvento !== undefined ? { fechaEvento: respuesta.fechaEvento } : {}),
                ...(mismaPieza && respuesta.tallaId !== undefined ? { tallaId: respuesta.tallaId, talla: respuesta.talla?.nombre ?? item.talla } : {}),
                ...(mismaPieza && respuesta.precioUnitario !== undefined ? { precioUnitario: respuesta.precioUnitario } : {})
            };
        }));
        this.aplicarFiltrosBatas();
    }
    private fechaApi(value: Date | string | null): string | undefined {
        if (!value) return undefined;
        if (value instanceof Date) return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`;
        const match = String(value).match(/^(\d{4}-\d{2}-\d{2})/);
        return match?.[1];
    }
    private fechaLocal(value: Date | string | null): Date | null {
        const iso = this.fechaApi(value);
        if (!iso) return null;
        const [year, month, day] = iso.split('-').map(Number);
        return new Date(year, month - 1, day);
    }
    abrirAcciones(event: PointerEvent, pedido: Pedido, menu: Menu): void {
        event.preventDefault();
        event.stopPropagation();
        this.pedidoSeleccionado = pedido;
        this.acciones[4].visible = pedido.cantidadAdicionales > 0;
        menu.show(event);
    }
    verDetalle(): void { if (this.pedidoSeleccionado) this.router.navigate(['/pedidos', this.pedidoSeleccionado.id]); }
    verDetalleDirecto(pedido: Pedido): void { this.pedidoSeleccionado = pedido; this.verDetalle(); }
    ordenProduccionDirecta(pedido: Pedido): void { this.pedidoSeleccionado = pedido; this.abrirDocumento('produccion'); }
    editarPedido(): void { if (this.pedidoSeleccionado) this.router.navigate(['/formulario'], { queryParams: { pedidoId: this.pedidoSeleccionado.id } }); }
    avisoMock(accion: string): void { this.messages.add({ severity: 'info', summary: accion, detail: 'Funcionalidad preparada para futura implementación.' }); }
    abrirAdicional(adicional?: PedidoAdicional): void {
        if (!this.pedidoSeleccionado) return;
        this.adicionalEditando = adicional;
        this.mostrarAdicionalForm = true;
    }
    adicionalGuardado(): void {
        this.mostrarAdicionalForm = false;
        this.adicionalEditando = undefined;
        this.cargarDatos();
    }
    abrirAdicionales(): void {
        if (!this.pedidoSeleccionado) return;
        this.pedidosService.getPedidoById(this.pedidoSeleccionado.id).subscribe({
            next: (pedido) => { if (pedido) { this.pedidoSeleccionado = pedido; this.mostrarAdicionales.set(true); } },
            error: (error: unknown) => this.messages.add({ severity: 'error', summary: 'No se pudieron cargar los adicionales', detail: getApiErrorMessage(error) })
        });
    }
    abrirDocumento(tipo: PedidoDocumentoTipo): void {
        if (!this.pedidoSeleccionado) return;
        this.pedidosService.getPedidoById(this.pedidoSeleccionado.id).subscribe({
            next: (pedido) => {
                if (!pedido) return;
                this.pedidoSeleccionado = pedido;
                this.tipoDocumento = tipo;
                this.alcanceDocumento = pedido.cantidadAdicionales ? 'completo' : 'original';
                this.adicionalesSeleccionados = pedido.adicionales.map((adicional) => adicional.id);
                if (pedido.cantidadAdicionales) this.mostrarAlcanceDocumento.set(true); else this.mostrarDocumento.set(true);
            },
            error: (error: unknown) => this.messages.add({ severity: 'error', summary: 'No se pudo cargar el pedido', detail: getApiErrorMessage(error) })
        });
    }
    continuarDocumento(): void {
        if (this.alcanceDocumento === 'adicionales' && !this.adicionalesSeleccionados.length) {
            this.messages.add({ severity: 'warn', summary: 'Selecciona un adicional', detail: 'Elige al menos un adicional para continuar.' });
            return;
        }
        this.mostrarAlcanceDocumento.set(false);
        this.mostrarDocumento.set(true);
    }
    alternarAdicionalSeleccionado(id: string, seleccionado: boolean): void {
        this.adicionalesSeleccionados = seleccionado ? [...new Set([...this.adicionalesSeleccionados, id])] : this.adicionalesSeleccionados.filter((actual) => actual !== id);
    }
    async descargarPdf(): Promise<void> {
        if (this.generandoPdf() || !this.pedidoSeleccionado) return;
        const sheet = this.documentoPreview?.nativeElement.querySelector<HTMLElement>('.document-sheet');
        if (!sheet) return;
        this.generandoPdf.set(true);
        try {
            await this.documentoPreviewComponent?.esperarReferencias();
            await this.esperarRenderizado();
            await this.esperarImagenesRenderizadas(sheet);
            if (this.tipoDocumento === 'produccion') {
                const canvases = await this.capturarPaginasProduccion(sheet);
                this.guardarPdf(canvases);
            } else {
                const canvas = await this.capturarDocumento(sheet);
                this.guardarPdf(canvas);
            }
        } catch (error) {
            console.error('Error al generar PDF', error);
            this.messages.add({ severity: 'error', summary: 'No se pudo generar el PDF', detail: 'Ocurrió un error al preparar el documento.' });
        } finally { this.generandoPdf.set(false); }
    }
    private async esperarRenderizado(): Promise<void> {
        await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
        if (document.fonts?.ready) await document.fonts.ready;
    }
    private async esperarImagenesRenderizadas(container: HTMLElement): Promise<void> {
        await Promise.all(Array.from(container.querySelectorAll<HTMLImageElement>('img')).map((imagen) => imagen.complete ? Promise.resolve() : new Promise<void>((resolve) => { imagen.addEventListener('load', () => resolve(), { once: true }); imagen.addEventListener('error', () => resolve(), { once: true }); })));
    }
    private async capturarDocumento(sheet: HTMLElement): Promise<HTMLCanvasElement> {
        const clone = sheet.cloneNode(true) as HTMLElement;
        const wrappers = Array.from(clone.querySelectorAll<HTMLElement>('.document-table-wrapper'));
        const exportandoCliente = this.tipoDocumento === 'cliente';
        const captureWidth = exportandoCliente ? 794 : Math.max(sheet.scrollWidth, sheet.clientWidth, 1024);
        const host = document.createElement('div');
        host.style.position = 'fixed'; host.style.left = '-100000px'; host.style.top = '0'; host.style.width = `${captureWidth}px`; host.style.background = '#fff'; host.style.pointerEvents = 'none';
        if (exportandoCliente) clone.classList.add('pdf-export-mode');
        clone.style.width = `${captureWidth}px`; clone.style.minWidth = exportandoCliente ? `${captureWidth}px` : ''; clone.style.maxWidth = exportandoCliente ? `${captureWidth}px` : 'none'; clone.style.boxSizing = exportandoCliente ? 'border-box' : ''; clone.style.minHeight = '0'; clone.style.margin = '0'; clone.style.boxShadow = 'none';
        wrappers.forEach((wrapper) => { wrapper.style.overflow = 'visible'; wrapper.style.width = '100%'; });
        host.appendChild(clone); document.body.appendChild(host);
        try {
            await this.esperarRenderizado();
            return await html2canvas(clone, { backgroundColor: '#fff', scale: 2, useCORS: true, logging: false, width: captureWidth, windowWidth: captureWidth, scrollX: 0, scrollY: 0 });
        } finally { host.remove(); }
    }
    private async capturarPaginasProduccion(sheet: HTMLElement): Promise<HTMLCanvasElement[]> {
        const captureWidth = 1024;
        const usableWidth = 297 - 16;
        const usableHeight = 210 - 16;
        const pageHeight = usableHeight * captureWidth / usableWidth;
        const host = document.createElement('div');
        host.style.position = 'fixed'; host.style.left = '-100000px'; host.style.top = '0'; host.style.width = `${captureWidth}px`; host.style.background = '#fff'; host.style.pointerEvents = 'none';
        const pages = await construirPaginasProduccion(sheet, { captureWidth, pageHeight });
        pages.forEach((page) => host.appendChild(page));
        document.body.appendChild(host);
        try {
            await this.esperarRenderizado();
            await this.esperarImagenesRenderizadas(host);
            return await Promise.all(pages.map((page) => html2canvas(page, { backgroundColor: '#fff', scale: 2, useCORS: true, logging: false, width: captureWidth, windowWidth: captureWidth, scrollX: 0, scrollY: 0 })));
        } finally { host.remove(); }
    }
    private guardarPdf(canvas: HTMLCanvasElement | HTMLCanvasElement[]): void {
        const pdf = new jsPDF({ orientation: this.tipoDocumento === 'produccion' ? 'landscape' : 'portrait', unit: 'mm', format: 'a4' });
        const margin = 8; const pageWidth = pdf.internal.pageSize.getWidth(); const pageHeight = pdf.internal.pageSize.getHeight(); const usableWidth = pageWidth - margin * 2; const usableHeight = pageHeight - margin * 2;
        if (Array.isArray(canvas)) {
            canvas.forEach((pageCanvas, index) => {
                if (index) pdf.addPage();
                const renderedHeight = (pageCanvas.height * usableWidth) / pageCanvas.width;
                pdf.addImage(pageCanvas.toDataURL('image/png'), 'PNG', margin, margin, usableWidth, renderedHeight);
            });
            pdf.save(`${this.pedidoSeleccionado?.folio ?? 'PEDIDO'}-TALLER.pdf`);
            return;
        }
        const sourcePageHeight = (usableHeight * canvas.width) / usableWidth; const epsilon = this.tipoDocumento === 'cliente' ? 0.5 : 0; const pageCount = Math.max(1, Math.ceil(((canvas.height * usableWidth / canvas.width) - epsilon) / usableHeight));
        for (let page = 0; page < pageCount; page++) { if (page) pdf.addPage(); const sourceY = page * sourcePageHeight; const sourceHeight = Math.min(sourcePageHeight, canvas.height - sourceY); const slice = document.createElement('canvas'); slice.width = canvas.width; slice.height = Math.max(1, Math.ceil(sourceHeight)); const context = slice.getContext('2d'); if (!context) throw new Error('No se pudo preparar la página del PDF.'); context.fillStyle = '#fff'; context.fillRect(0, 0, slice.width, slice.height); context.drawImage(canvas, 0, sourceY, canvas.width, sourceHeight, 0, 0, slice.width, slice.height); pdf.addImage(slice.toDataURL('image/png'), 'PNG', margin, margin, usableWidth, (slice.height * usableWidth) / canvas.width); }
        pdf.save(`${this.pedidoSeleccionado?.folio ?? 'PEDIDO'}-${this.tipoDocumento === 'cliente' ? 'CLIENTE' : 'TALLER'}.pdf`);
    }
    abrirCambioEstatus(): void {
        if (!this.pedidoSeleccionado) return;
        this.nuevoEstatus = this.pedidoSeleccionado.estatus;
        this.observacionesEstatus = this.nuevoEstatus === 'SITUACION' ? this.pedidoSeleccionado.observaciones ?? '' : '';
        this.mostrarEstatus = true;
    }
    motivoSituacionInvalido(): boolean { return this.nuevoEstatus === 'SITUACION' && !this.observacionesEstatus.trim(); }
    cerrarCambioEstatus(visible: boolean): void { this.mostrarEstatus = visible; if (!visible) this.observacionesEstatus = ''; }
    guardarEstatus(): void {
        if (!this.pedidoSeleccionado) return;
        if (this.motivoSituacionInvalido()) { this.messages.add({ severity: 'warn', summary: 'Motivo requerido', detail: 'Ingresa el motivo de la situación.' }); return; }
        const observaciones = this.nuevoEstatus === 'SITUACION' ? this.observacionesEstatus.trim() : undefined;
        this.pedidosService.actualizarEstatus(this.pedidoSeleccionado.id, this.nuevoEstatus, undefined, observaciones).subscribe({
            next: () => { this.cerrarCambioEstatus(false); this.cargarDatos(); this.messages.add({ severity: 'success', summary: 'Estatus actualizado', detail: `${this.pedidoSeleccionado?.folio} ahora está ${this.formatoEstatus(this.nuevoEstatus)}.` }); },
            error: (error: unknown) => this.messages.add({ severity: 'error', summary: 'No se pudo actualizar', detail: getApiErrorMessage(error) })
        });
    }
    formatoEstatus(estatus: PedidoEstatus): string { return this.estatusLabels[estatus] ?? estatus; }
    severidad(estatus: PedidoEstatus): 'success' | 'info' | 'warn' | 'danger' | 'secondary' | 'contrast' { return this.estatusSeverities[estatus] ?? 'secondary'; }
    urgencia(pedido: Pedido) { return getUrgenciaEvento(pedido.fechaEvento, pedido.estatus); }
    etiquetaTipo(id: string): string { return this.tiposEncaje.find((item) => item.value === id)?.label ?? id; }
    normalizarEstatusBata(value: unknown): EstatusEncaje { return String(value ?? 'SIN_SOLICITAR').trim().toUpperCase() as EstatusEncaje; }
    etiquetaEstatusBata(value: EstatusEncaje): string { const normalizado = this.normalizarEstatusBata(value); return this.estatusEncaje.find((item) => item.value === normalizado)?.label ?? normalizado; }
    severidadBata(value: EstatusEncaje): 'info' | 'warn' | 'success' | 'secondary' { const normalizado = this.normalizarEstatusBata(value); return normalizado === 'SIN_SOLICITAR' ? 'secondary' : normalizado === 'SOLICITADA' ? 'info' : normalizado === 'YA_LLEGO' ? 'warn' : normalizado === 'EN_PRODUCCION' ? 'info' : 'success'; }
    etiquetaPedido(value: string | null | undefined): string { return this.estatusPedido.find((item) => item.value === value)?.label ?? value ?? '—'; }
    severidadPedido(value: string | null | undefined): 'success' | 'info' | 'warn' | 'danger' | 'secondary' { return value === 'ENTREGADO' ? 'success' : value === 'SITUACION' ? 'danger' : value === 'POR_LIQUIDAR' ? 'warn' : 'info'; }
    fecha(value: Date | string | null): string { return value ? new Date(`${String(value).slice(0, 10)}T12:00:00`).toLocaleDateString('es-MX') : '—'; }
    precio(value: number): string { return value.toLocaleString('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 }); }
    fechaBata(value: Date | string | null): string { return value ? new Date(`${String(value).slice(0, 10)}T12:00:00`).toLocaleDateString('es-MX') : '—'; }
    private calendario(value: Date | string): number {
        if (value instanceof Date) return Date.UTC(value.getFullYear(), value.getMonth(), value.getDate());
        const [year, month, day] = String(value).slice(0, 10).split('-').map(Number);
        return Number.isFinite(year) && Number.isFinite(month) && Number.isFinite(day) ? Date.UTC(year, month - 1, day) : Number.NaN;
    }

    private actualizarColumnas(tabla: TablaId, actualizar: (columnas: TableColumnConfig[]) => TableColumnConfig[]): void {
        const siguiente = actualizar(this.columnas(tabla));
        if (tabla === 'pedidos') this.pedidosColumnas.set(siguiente); else this.batasColumnas.set(siguiente);
        localStorage.setItem(`${this.storagePrefix}.${tabla}.columnas`, JSON.stringify(siguiente));
    }
    private clonarDefaults(columnas: TableColumnConfig[]): TableColumnConfig[] { return columnas.map((columna) => ({ ...columna })); }
    private leerVista(): VistaActiva { const valor = localStorage.getItem(`${this.storagePrefix}.vistaActiva`); return valor === 'batas' ? 'batas' : 'pedidos'; }
    private leerDensidad(tabla: TablaId): Densidad { const valor = localStorage.getItem(`${this.storagePrefix}.${tabla}.densidad`); return valor === 'comoda' || valor === 'compacta' ? valor : 'normal'; }
    private leerColumnas(tabla: TablaId, defaults: TableColumnConfig[]): TableColumnConfig[] {
        try {
            const parsed = JSON.parse(localStorage.getItem(`${this.storagePrefix}.${tabla}.columnas`) ?? 'null') as TableColumnConfig[] | null;
            const depuradas = Array.isArray(parsed) && tabla === 'batas' ? parsed.filter((columna) => columna.id !== 'seguimiento') : parsed;
            if (!depuradas || depuradas.length !== defaults.length || depuradas.some((columna) => !defaults.some((base) => base.id === columna.id))) return this.clonarDefaults(defaults);
            const baseById = new Map(defaults.map((columna) => [columna.id, columna]));
            const normalizadas = depuradas.map((columna, index) => ({ ...baseById.get(columna.id)!, ...columna, required: baseById.get(columna.id)!.required, order: index, visible: baseById.get(columna.id)!.required ? true : Boolean(columna.visible) }));
            if (tabla === 'batas') localStorage.setItem(`${this.storagePrefix}.${tabla}.columnas`, JSON.stringify(normalizadas));
            return normalizadas;
        } catch { return this.clonarDefaults(defaults); }
    }
}
