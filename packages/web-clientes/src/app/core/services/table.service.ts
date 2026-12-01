import { Injectable, inject } from '@angular/core'
import { HttpClient } from '@angular/common/http'
import { Observable } from 'rxjs'
import { API_URL } from '@resttek/web-shared'
import { Table } from '../models/table.model'

@Injectable({ providedIn: 'root' })
export class TableService {
  private readonly http = inject(HttpClient)
  private readonly apiUrl = inject(API_URL)

  getAll(restaurantId: string): Observable<Table[]> {
    return this.http.get<Table[]>(`${this.apiUrl}/public/restaurants/${restaurantId}/tables`)
  }

  occupy(restaurantId: string, tableId: string): Observable<Table> {
    return this.http.post<Table>(`${this.apiUrl}/restaurants/${restaurantId}/tables/${tableId}/occupy`, {})
  }

  lookupReservation(restaurantId: string, reservationCode: string): Observable<Table> {
    return this.http.post<Table>(`${this.apiUrl}/restaurants/${restaurantId}/tables/reservation`, { reservationCode })
  }

  redeem(restaurantId: string, reservationCode: string): Observable<Table> {
    return this.http.post<Table>(`${this.apiUrl}/restaurants/${restaurantId}/tables/redeem`, { reservationCode })
  }

  mine(restaurantId: string): Observable<Table> {
    return this.http.get<Table>(`${this.apiUrl}/restaurants/${restaurantId}/tables/mine`)
  }
}
