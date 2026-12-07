export type TipoEncaje = 'manga_encaje' | 'manga_holanes' | 'manga_encaje_largo' | 'manga_encaje_2';
export type EstatusEncaje = 'SIN_SOLICITAR' | 'SOLICITADA' | 'YA_LLEGO' | 'EN_PRODUCCION' | 'LISTA';
export type EstatusPedidoEncaje = 'EN_PRODUCCION' | 'BATAS_NORMALES_LISTAS';

export interface BataEncaje {
    id: string;
    productoId: string;
    pedidoId: string;
    pedidoFolio: string;
    clienteNombre: string;
    adicionalId?: string | null;
    adicionalFolio?: string | null;
    terminacionContacto: string;
    tipoEncajeId: TipoEncaje;
    tipoEncajeNombre?: string | null;
    estatusEncaje: EstatusEncaje;
    estatusPedido: EstatusPedidoEncaje;
    estatusPedidoPrincipal?: string | null;
    fechaEvento: Date | string | null;
    tallaId: string | null;
    talla: string | null;
    color: string | null;
    observaciones: string;
    proveedorId: string;
    precioUnitario: number;
}

export interface BataEncajeCambios {
    terminacionContacto?: string;
    fechaEvento?: string;
    tallaId?: string;
    precioUnitario?: number;
}

export interface BataEncajeEditResponse {
    id: string;
    pedidoId: string;
    terminacionContacto?: string;
    fechaEvento?: string | null;
    tallaId?: string | null;
    talla?: { id: string; nombre: string } | null;
    precioUnitario?: number;
}
