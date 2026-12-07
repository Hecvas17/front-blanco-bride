import { dateToApiDate } from '../../../core/api/api-date';
import { AlineacionBordado, ColorTextoModo, FormularioPedido, PersonalizacionBata, ProductoAdicionalPedido, EstatusProveedorProducto } from '../../formulario/models/formulario.model';
import { Pedido, PedidoAdicional, PedidoComplemento, PedidoPersonalizacion, PedidoProductoAdicional } from '../models/pedido.model';
import { agruparProductosVisualmente, claveVisual } from '../utils/productos-agrupacion';

export interface CrearProductoRequest {
    tipo: string;
    cantidad: number;
    precioUnitario: number;
    proveedorId?: string;
    estatusProveedor?: string;
    colorId?: string;
    colorTextoId?: string;
    colorTextoModo?: ColorTextoModo;
    colorTextoPersonalizado?: string;
    tallaId?: string;
    texto?: string;
    bordadoFrontal?: string;
    bordadoPosterior?: string;
    alineacionBordado?: AlineacionBordado;
    observaciones?: string;
    tipoEncajeId?: string;
    estatusBataEncaje?: string;
    tallaMascota?: string;
    opcionPantufla?: string;
}

export interface CrearPedidoRequest {
    numeroPedido: number;
    esUrgente: boolean;
    clienteId: string | null;
    clienteNombre: string;
    fechaEvento: string;
    ubicacion: string;
    terminacionContacto: string;
    tipoCliente: string;
    tipoClienteOtro?: string | null;
    anticipo: number;
    tipografiaId: string;
    dualTexto: string;
    productos: CrearProductoRequest[];
}

export interface ActualizarPedidoRequest {
    clienteId?: string | null;
    clienteNombre?: string;
    fechaEvento?: string;
    ubicacion?: string;
    terminacionContacto?: string;
    tipoCliente?: string;
    tipoClienteOtro?: string | null;
    anticipo?: number;
    tipografiaId?: string | null;
    dualTexto?: string;
    esUrgente?: boolean;
}

const upperEnum = (value: string | null | undefined): string | undefined => (value ? value.toUpperCase() : undefined);
const tipoCliente = (value: string | null | undefined): string => ({ Novia: 'novia', Quinceañera: 'quinceanera', Negocio: 'negocio', Otro: 'otro' })[value ?? 'Otro'] ?? 'otro';
const dual = (value: string | null | undefined): string =>
    ({ centrado: 'DUAL_CENTRADO', lado: 'DUAL_LADO', ninguno: 'NINGUNO', 'Dual Centrado': 'DUAL_CENTRADO', 'Dual de Lado': 'DUAL_LADO', 'Ningún Dual': 'NINGUNO' })[value ?? 'ninguno'] ?? 'NINGUNO';
const tipoProducto = (tipo: string): string =>
    ({
        bata: 'BATA_NORMAL',
        adulto: 'BATA_NORMAL',
        infantil: 'BATA_INFANTIL',
        encaje: 'BATA_ENCAJE',
        bata_encaje: 'BATA_ENCAJE',
        pantalon: 'PANTALON',
        toalla: 'TOALLA',
        panuelo: 'PANUELO',
        panuelo_mascota: 'PANUELO_MASCOTA',
        pantuflas: 'PANTUFLAS',
        playera_hombre: 'PLAYERA_HOMBRE'
    })[tipo] ?? tipo.toUpperCase();
const isUuid = (value: string): boolean => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
const normalizarEstatusPedido = (value: unknown): Pedido['estatus'] => String(value ?? '').trim().toUpperCase() as Pedido['estatus'];
const normalizarBooleano = (value: unknown): boolean => value === true || value === 1 || value === 'true';
const normalizarOpcionPantufla = (value: unknown): ProductoAdicionalPedido['opcionPantufla'] =>
    ({
        XV_BORDADO_PLATA: 'XV_BORDADO_PLATA',
        XV_BORDADO_DORADO: 'XV_BORDADO_DORADO',
        BRIDE_BORDADO: 'BRIDE_BORDADO',
        SIN_BORDADO: 'SIN_BORDADO',
        XV_PLATA: 'XV_BORDADO_PLATA',
        XV_DORADO: 'XV_BORDADO_DORADO',
        BRIDE: 'BRIDE_BORDADO'
    } as Record<string, ProductoAdicionalPedido['opcionPantufla']>)[String(value ?? '').trim().toUpperCase()] ?? null;
const numeroDesdeFolio = (folio: unknown): number | null => {
    const match = String(folio ?? '').match(/^PED-(\d+)/i);
    return match ? Number(match[1]) : null;
};
const mapColorTexto = (aplicaColorTexto: boolean, modo: ColorTextoModo | undefined, id: string | null | undefined, personalizado: string | null | undefined): Pick<CrearProductoRequest, 'colorTextoModo' | 'colorTextoId' | 'colorTextoPersonalizado'> => {
    if (!aplicaColorTexto) return {};
    if (modo === 'CATALOGO') return id ? { colorTextoModo: 'CATALOGO', colorTextoId: id } : {};
    if (modo === 'NINGUNO') return { colorTextoModo: 'NINGUNO' };
    if (modo === 'PERSONALIZADO') return personalizado ? { colorTextoModo: 'PERSONALIZADO', colorTextoPersonalizado: personalizado } : {};
    if (id) return { colorTextoModo: 'CATALOGO', colorTextoId: id };
    if (personalizado) return { colorTextoModo: 'PERSONALIZADO', colorTextoPersonalizado: personalizado };
    return {};
};

export function mapFormularioToCrearPedidoRequest(formulario: FormularioPedido): CrearPedidoRequest {
    const batas: CrearProductoRequest[] = formulario.personalizaciones.map((bata) => mapBata(bata));
    const productos = formulario.productosAdicionales.map((producto) => mapProducto(producto));
    const complementos = formulario.complementos
        .filter((item) => item.cantidad > 0)
        .map((item) => mapComplemento(item))
        .filter((item): item is CrearProductoRequest => item !== null);
    const request: CrearPedidoRequest = {
        numeroPedido: Number(formulario.numeroPedido),
        esUrgente: Boolean(formulario.esUrgente),
        clienteId: formulario.clienteId,
        clienteNombre: formulario.clienteNombre,
        fechaEvento: dateToApiDate(formulario.fechaEvento) ?? '',
        ubicacion: formulario.ubicacion,
        terminacionContacto: formulario.terminacionContacto,
        tipoCliente: tipoCliente(formulario.tipoCliente),
        tipoClienteOtro: formulario.tipoClienteOtro || null,
        anticipo: formulario.anticipo,
        tipografiaId: formulario.tipografiaId ?? '',
        dualTexto: dual(formulario.dualTexto),
        productos: [...batas, ...productos, ...complementos]
    };
    validateUuidRelations(request);
    return request;
}

export function mapFormularioToActualizarPedidoRequest(formulario: FormularioPedido): ActualizarPedidoRequest {
    return {
        clienteId: formulario.clienteId,
        clienteNombre: formulario.clienteNombre,
        fechaEvento: dateToApiDate(formulario.fechaEvento) ?? undefined,
        ubicacion: formulario.ubicacion,
        terminacionContacto: formulario.terminacionContacto,
        tipoCliente: tipoCliente(formulario.tipoCliente),
        tipoClienteOtro: formulario.tipoClienteOtro || null,
        anticipo: formulario.anticipo,
        tipografiaId: formulario.tipografiaId,
        dualTexto: dual(formulario.dualTexto),
        esUrgente: formulario.esUrgente
    };
}

function mapBata(bata: PersonalizacionBata): CrearProductoRequest {
    return {
        tipo: tipoProducto(bata.tipo),
        cantidad: bata.cantidad,
        precioUnitario: bata.precio,
        proveedorId: bata.proveedorId ?? undefined,
        estatusProveedor: upperEnum(bata.estatusProveedor),
        colorId: bata.colorId ?? undefined,
        tallaId: bata.tallaId ?? undefined,
        ...mapColorTexto(true, bata.colorTextoModo, bata.colorBordadoId, bata.colorTextoPersonalizado),
        bordadoFrontal: bata.bordadoFrontal,
        bordadoPosterior: bata.bordadoPosterior,
        alineacionBordado: bata.alineacionBordado ?? 'CENTRO',
        observaciones: bata.observaciones,
        tipoEncajeId: bata.tipo === 'encaje' ? (bata.tipoBataId ?? undefined) : undefined,
        estatusBataEncaje: bata.tipo === 'encaje' ? upperEnum('SOLICITADA') : undefined
    };
}

function validateUuidRelations(request: CrearPedidoRequest): void {
    const relations: Array<[string, string | null | undefined]> = [
        ['clienteId', request.clienteId],
        ['tipografiaId', request.tipografiaId]
    ];
    request.productos.forEach((product, index) => {
        relations.push(
            [`productos.${index}.proveedorId`, product.proveedorId],
            [`productos.${index}.colorId`, product.colorId],
            [`productos.${index}.colorTextoId`, product.colorTextoId],
            [`productos.${index}.tallaId`, product.tallaId],
            [`productos.${index}.tipoEncajeId`, product.tipoEncajeId]
        );
    });
    const invalid = relations.find(([, value]) => value !== null && value !== undefined && value !== '' && !isUuid(value));
    if (invalid) throw new Error(`${invalid[0]} debe contener un UUID real del catálogo.`);
}

function mapProducto(producto: ProductoAdicionalPedido): CrearProductoRequest {
    return {
        tipo: upperEnum(producto.tipo) ?? producto.tipo,
        cantidad: producto.cantidad,
        precioUnitario: producto.precio,
        proveedorId: producto.proveedorId ?? undefined,
        estatusProveedor: upperEnum(producto.estatusProveedor),
        colorId: producto.colorProductoId ?? undefined,
        ...mapColorTexto(producto.tipo === 'panuelo' || producto.tipo === 'panuelo_mascota', producto.colorTextoModo, producto.colorTextoId, producto.colorTextoPersonalizado),
        tallaId: producto.tallaId ?? undefined,
        texto: producto.texto,
        observaciones: producto.observaciones,
        tipoEncajeId: producto.tipoEncajeId ?? undefined,
        estatusBataEncaje: upperEnum(producto.estatusBataEncaje),
        tallaMascota: upperEnum(producto.tallaMascota),
        opcionPantufla: normalizarOpcionPantufla(producto.opcionPantufla) ?? undefined
    };
}

function mapComplemento(complemento: FormularioPedido['complementos'][number]): CrearProductoRequest | null {
    const tipo = ({ pantuflas: 'pantuflas', playeras: 'playera_hombre', toallas: 'toalla', panuelos: 'panuelo', 'panuelos-mascotas': 'panuelo_mascota' } as Record<string, string>)[complemento.tipo ?? complemento.complementoId];
    if (!tipo) return null;
    return {
        tipo,
        cantidad: complemento.cantidad,
        precioUnitario: complemento.precio,
        proveedorId: complemento.proveedorId ?? undefined,
        estatusProveedor: upperEnum(complemento.estatusProveedor ?? 'pendiente'),
        colorId: complemento.colorProductoId ?? undefined,
        ...mapColorTexto(tipo === 'panuelo' || tipo === 'panuelo_mascota', complemento.colorTextoModo, complemento.colorTextoId, complemento.colorTextoPersonalizado),
        tallaId: complemento.tallaId ?? undefined,
        texto: complemento.texto,
        observaciones: complemento.observaciones,
        tallaMascota: upperEnum(complemento.tallaMascota),
        opcionPantufla: normalizarOpcionPantufla(complemento.opcionPantufla) ?? undefined
    };
}

export function mapApiPedidoToViewModel(api: any): Pedido {
    const productos = (api.productos ?? []) as any[];
    const adicionales = (api.adicionales ?? []) as any[];
    const original = productos.map(mapProductToAdditional);
    const personalizaciones = original.filter((item) => (item.tipo as string) === 'bata_normal' || (item.tipo as string) === 'bata_infantil').map(mapProductToPersonalizacion);
    const productosAdicionales = original.filter((item) => (item.tipo as string) !== 'bata_normal' && (item.tipo as string) !== 'bata_infantil');
    return {
        id: api.id,
        folio: api.folio,
        numeroPedido: typeof api.numeroPedido === 'number' ? api.numeroPedido : numeroDesdeFolio(api.folio),
        esUrgente: normalizarBooleano(api.esUrgente),
        clienteId: api.clienteId ?? null,
        clienteNombre: api.clienteNombre,
        fechaEvento: api.fechaEvento,
        tipoCliente: api.tipoCliente,
        tipoClienteOtro: api.tipoClienteOtro ?? null,
        ubicacion: api.ubicacion,
        terminacionContacto: api.terminacionContacto,
        cantidadBatas: api.cantidadBatas ?? personalizaciones.reduce((sum, item) => sum + item.cantidad, 0),
        cantidadComplementos: api.cantidadComplementos ?? productosAdicionales.reduce((sum, item) => sum + item.cantidad, 0),
        cantidadAdicionales: api.cantidadAdicionales ?? api.adicionalesCount ?? api._count?.adicionales ?? api.adicionales?.length ?? 0,
        subtotalPersonalizaciones: api.totalOriginal ?? api.total ?? 0,
        subtotalComplementos: api.totalAdicionales ?? 0,
        totalOriginal: api.totalOriginal ?? api.total ?? 0,
        total: api.total ?? api.totalOriginal ?? 0,
        anticipo: api.anticipo ?? 0,
        restante: api.restante ?? api.restanteOriginal ?? 0,
        estatus: normalizarEstatusPedido(api.estatus),
        estatusPedidoEncaje: api.estatusPedidoEncaje ?? null,
        observaciones: api.observaciones ?? '',
        creadoEn: api.creadoEn,
        actualizadoEn: api.actualizadoEn,
        personalizaciones,
        complementos: [],
        tipografia: api.tipografia?.nombre ?? api.tipografiaId ?? '',
        tipografiaId: api.tipografiaId ?? api.tipografia?.id ?? null,
        dualTexto: api.dualTexto ?? '',
        referencias: (api.referencias ?? []).map((referencia: any) => ({
            id: referencia.id,
            pedidoId: referencia.pedidoId ?? api.id,
            nombre: referencia.nombre ?? referencia.nombreArchivo ?? 'Referencia',
            tipo: referencia.tipo ?? referencia.tipoMime ?? 'Archivo',
            nombreArchivo: referencia.nombreArchivo,
            tipoMime: referencia.tipoMime,
            rutaArchivo: referencia.rutaArchivo,
            tamanoBytes: referencia.tamanoBytes,
            archivoUrl: referencia.archivoUrl,
            creadoEn: referencia.creadoEn
        })),
        adicionales: adicionales.map(mapAdditional),
        productosAdicionales
    };
}

function mapProductToAdditional(product: any): PedidoProductoAdicional {
    const colorTextoModo = (product.colorTextoModo ?? (product.colorTextoId ? 'CATALOGO' : product.colorTextoPersonalizado ? 'PERSONALIZADO' : 'NINGUNO')) as ColorTextoModo;
    return {
        id: product.id,
        idTemporal: product.id,
        grupoProductoId: product.grupoProductoId ?? null,
        tipo: product.tipo,
        cantidad: product.cantidad ?? 1,
        precio: product.precioUnitario ?? 0,
        colorProductoId: product.colorId,
        colorTextoId: product.colorTextoId,
        colorTextoModo,
        colorTextoPersonalizado: product.colorTextoPersonalizado ?? null,
        tallaId: product.tallaId,
        tipoEncajeId: product.tipoEncajeId,
        estatusBataEncaje: product.estatusBataEncaje,
        tallaMascota: product.tallaMascota,
        opcionPantufla: normalizarOpcionPantufla(product.opcionPantufla),
        bordadoFrontal: product.bordadoFrontal,
        bordadoPosterior: product.bordadoPosterior,
        alineacionBordado: product.alineacionBordado,
        texto: product.texto,
        observaciones: product.observaciones,
        proveedorId: product.proveedorId ?? '',
        estatusProveedor: product.estatusProveedor ?? 'pendiente',
        colorNombre: product.color?.nombre ?? null,
        colorTextoNombre: colorTextoModo === 'PERSONALIZADO' ? product.colorTextoPersonalizado ?? null : colorTextoModo === 'NINGUNO' ? 'Ninguno' : product.colorTexto?.nombre ?? null,
        tallaNombre: product.talla?.nombre ?? null,
        proveedorNombre: product.proveedor?.nombre ?? null,
        tipoEncajeNombre: product.tipoEncaje?.nombre ?? null
    };
}
function mapProductToPersonalizacion(product: PedidoProductoAdicional): PedidoPersonalizacion {
    return {
        id: product.idTemporal,
        grupoProductoId: product.grupoProductoId ?? null,
        colorId: product.colorProductoId,
        tallaId: product.tallaId,
        colorTextoId: product.colorTextoId,
        colorTextoModo: product.colorTextoModo,
        colorTextoPersonalizado: product.colorTextoPersonalizado,
        tipoBataId: (product.tipo as string) === 'bata_infantil' ? 'infantil' : 'normal',
        cantidad: product.cantidad,
        tipo: (product.tipo as string) === 'bata_infantil' ? 'infantil' : 'adulto',
        color: product.colorNombre ?? product.colorProductoId ?? '',
        talla: product.tallaNombre ?? product.tallaId ?? '',
        bordadoFrontal: product.bordadoFrontal ?? '',
        bordadoPosterior: product.bordadoPosterior ?? '',
        alineacionBordado: product.alineacionBordado ?? 'CENTRO',
        colorBordado: product.colorTextoModo === 'PERSONALIZADO' ? product.colorTextoPersonalizado ?? '' : product.colorTextoNombre ?? product.colorNombre ?? '',
        precio: product.precio,
        observaciones: product.observaciones ?? '',
        proveedorId: product.proveedorId,
        estatusProveedor: product.estatusProveedor
    };
}
function mapAdditional(api: any): PedidoAdicional {
    return {
        id: api.id,
        folio: api.folio,
        pedidoId: api.pedidoId ?? '',
        creadoEn: api.creadoEn,
        productos: (api.productos ?? []).map((product: any) => ({ ...mapProductToAdditional(product), colorProductoId: product.colorId, tallaId: product.tallaId, color: product.color?.nombre, talla: product.talla?.nombre })),
        observaciones: api.observaciones ?? undefined,
        total: api.total ?? 0
    };
}

export function mapApiProductToViewModel(api: any): PedidoProductoAdicional {
    return mapProductToAdditional(api);
}

export function mapPedidoToFormulario(pedido: Pedido): FormularioPedido {
    const personalizaciones = agruparProductosVisualmente(pedido.personalizaciones, (bata) => claveVisual(bata.tipo, bata.colorId, bata.tallaId, bata.bordadoFrontal, bata.bordadoPosterior, bata.colorTextoModo, bata.colorTextoId, bata.colorTextoPersonalizado, bata.alineacionBordado, bata.observaciones, bata.proveedorId)).map((grupo) => {
        const bata = grupo.productoRepresentativo;
        return {
            idTemporal: bata.id ?? `bata-${grupo.grupoProductoId ?? 'legacy'}`,
            grupoProductoId: grupo.grupoProductoId,
            piezasIds: grupo.piezas.map((pieza) => pieza.id).filter((id): id is string => Boolean(id)),
            tipo: (bata.tipo === 'infantil' ? 'infantil' : 'adulto') as PersonalizacionBata['tipo'],
            cantidad: grupo.cantidad,
            tipoBataId: bata.tipoBataId ?? (bata.tipo === 'infantil' ? 'infantil' : 'normal'),
            proveedorId: bata.proveedorId ?? null,
            estatusProveedor: 'pendiente' as const,
            colorId: bata.colorId ?? null,
            tallaId: bata.tallaId ?? null,
            bordadoFrontal: bata.bordadoFrontal,
            bordadoPosterior: bata.bordadoPosterior,
            alineacionBordado: bata.alineacionBordado ?? 'CENTRO',
            colorBordadoId: bata.colorTextoId ?? null,
            colorTextoModo: bata.colorTextoModo ?? (bata.colorTextoId ? 'CATALOGO' : 'NINGUNO'),
            colorTextoPersonalizado: bata.colorTextoPersonalizado ?? '',
            precio: bata.precio,
            observaciones: bata.observaciones
        };
    });
    const productosAdicionales = agruparProductosVisualmente(pedido.productosAdicionales, (producto) => claveVisual(producto.tipo, producto.colorProductoId, producto.tallaId, producto.texto, producto.bordadoFrontal, producto.bordadoPosterior, producto.colorTextoModo, producto.colorTextoId, producto.colorTextoPersonalizado, producto.alineacionBordado, producto.tipoEncajeId, producto.tallaMascota, producto.opcionPantufla, producto.observaciones, producto.proveedorId)).map((grupo) => {
        const producto = grupo.productoRepresentativo;
        return {
            complementoId: producto.idTemporal,
            idTemporal: producto.idTemporal,
            grupoProductoId: grupo.grupoProductoId,
            piezasIds: grupo.piezas.map((pieza) => pieza.idTemporal).filter((id): id is string => Boolean(id)),
            tipo: producto.tipo,
            cantidad: grupo.cantidad,
            precio: producto.precio,
            proveedorId: producto.proveedorId ?? null,
            estatusProveedor: producto.estatusProveedor,
            texto: producto.texto ?? '',
            observaciones: producto.observaciones ?? '',
            colorProductoId: producto.colorProductoId ?? null,
            colorTextoId: producto.colorTextoId ?? null,
            colorTextoModo: producto.colorTextoModo ?? (producto.colorTextoId ? 'CATALOGO' : 'NINGUNO'),
            colorTextoPersonalizado: producto.colorTextoPersonalizado ?? '',
            tallaId: producto.tallaId ?? null,
            tallaMascota: (producto.tallaMascota as ProductoAdicionalPedido['tallaMascota']) ?? null,
            opcionPantufla: (producto.opcionPantufla as ProductoAdicionalPedido['opcionPantufla']) ?? null,
            tipoEncajeId: producto.tipoEncajeId ?? null,
            estatusBataEncaje: producto.estatusBataEncaje
        };
    });
    return {
        numeroPedido: pedido.numeroPedido?.toString() ?? numeroDesdeFolio(pedido.folio)?.toString() ?? '',
        esUrgente: pedido.esUrgente,
        clienteId: pedido.clienteId,
        clienteNombre: pedido.clienteNombre,
        fechaEvento: pedido.fechaEvento ? new Date(`${String(pedido.fechaEvento).slice(0, 10)}T00:00:00`) : null,
        ubicacion: pedido.ubicacion,
        terminacionContacto: pedido.terminacionContacto,
        tipoCliente: ({ novia: 'Novia', quinceanera: 'Quinceañera', negocio: 'Negocio', otro: 'Otro' } as Record<string, FormularioPedido['tipoCliente']>)[pedido.tipoCliente] ?? null,
        tipoClienteOtro: pedido.tipoClienteOtro ?? '',
        anticipo: pedido.anticipo,
        personalizaciones,
        complementos: [],
        productosAdicionales,
        tipografiaId: pedido.tipografiaId ?? null,
        dualTexto: ({ DUAL_CENTRADO: 'Dual Centrado', DUAL_LADO: 'Dual de Lado', NINGUNO: 'Ningún Dual' } as Record<string, string>)[pedido.dualTexto] ?? pedido.dualTexto,
        detallesComplementos: pedido.detallesComplementos ?? '',
        referencias: [],
        referenciasPersistidas: pedido.referencias.map((referencia, index) => ({ id: referencia.id ?? `persistida-${index + 1}`, pedidoId: referencia.pedidoId ?? pedido.id, nombre: referencia.nombre, tipo: referencia.tipo, nombreArchivo: referencia.nombreArchivo, tipoMime: referencia.tipoMime, tamanoBytes: referencia.tamanoBytes, archivoUrl: referencia.archivoUrl, creadoEn: referencia.creadoEn?.toString() }))
    };
}
export function mapApiAdditionalProductToComplemento(api: any): PedidoComplemento {
    return { nombre: api.tipo, cantidad: api.cantidad, precio: api.precioUnitario ?? 0, proveedorId: api.proveedorId ?? '', estatusProveedor: api.estatusProveedor ?? 'pendiente' };
}
