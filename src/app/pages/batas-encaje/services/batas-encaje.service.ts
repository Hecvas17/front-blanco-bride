import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { BataEncaje, BataEncajeCambios, BataEncajeEditResponse, EstatusEncaje } from '../models/bata-encaje.model';

@Injectable({ providedIn: 'root' })
export class BatasEncajeService {
    private readonly http = inject(HttpClient);
    private readonly apiUrl = environment.apiUrl;

    getBatasEncaje(filters: { buscar?: string; estatus?: string; tipoEncajeId?: string; tallaId?: string; pedidoId?: string } = {}): Observable<BataEncaje[]> {
        let params = new HttpParams();
        Object.entries(filters).forEach(([key, value]) => {
            if (value) params = params.set(key, value);
        });
        return this.http.get<any[]>(`${this.apiUrl}/batas-encaje`, { params }).pipe(
            map((items) =>
                items.map((item) => ({
                    id: item.productoId,
                    productoId: item.productoId,
                    pedidoId: item.pedidoId,
                    pedidoFolio: item.pedidoFolio,
                    clienteNombre: item.clienteNombre ?? '',
                    adicionalId: item.adicionalId,
                    adicionalFolio: item.adicionalFolio,
                    terminacionContacto: item.terminacionContacto ?? '',
                    tipoEncajeId: item.tipoEncajeId,
                    tipoEncajeNombre: item.tipoEncajeNombre ?? null,
                    estatusEncaje: this.normalizarEstatus(item.estatusBataEncaje),
                    estatusPedido: item.estatusPedidoEncaje ?? 'EN_PRODUCCION',
                    estatusPedidoPrincipal: item.estatusPedido ?? null,
                    fechaEvento: item.fechaEvento,
                    tallaId: item.tallaId ?? null,
                    talla: item.tallaNombre ?? item.talla?.nombre ?? item.tallaId,
                    color: item.colorNombre ?? item.colorId,
                    observaciones: item.observaciones ?? '',
                    proveedorId: item.proveedorId ?? '',
                    precioUnitario: item.precioUnitario ?? 0
                }))
            )
        );
    }
    actualizarEstatusBata(productoId: string, estatus: EstatusEncaje): Observable<EstatusEncaje> {
        return this.http.patch<any>(`${this.apiUrl}/batas-encaje/${productoId}/estatus`, { estatusBataEncaje: estatus }).pipe(map((response) => this.normalizarEstatus(response?.estatusBataEncaje ?? estatus)));
    }
    actualizarDatos(productoId: string, cambios: BataEncajeCambios): Observable<BataEncajeEditResponse> {
        return this.http.patch<BataEncajeEditResponse>(`${this.apiUrl}/batas-encaje/${productoId}`, cambios);
    }

    private normalizarEstatus(value: unknown): EstatusEncaje {
        return String(value ?? 'SIN_SOLICITAR').trim().toUpperCase() as EstatusEncaje;
    }

}
