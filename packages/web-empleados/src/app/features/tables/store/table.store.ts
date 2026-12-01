import { Injectable, inject, signal } from '@angular/core'
import { firstValueFrom } from 'rxjs'
import { Table, TableStatus } from '../models/table.model'
import { TableService } from '../services/table.service'

@Injectable({ providedIn: 'root' })
export class TableStore {
  private readonly service = inject(TableService)

  private readonly _tables = signal<Table[]>([])
  private readonly _loading = signal(false)
  private readonly _error = signal<string | null>(null)
  private polling: ReturnType<typeof setInterval> | null = null

  readonly tables = this._tables.asReadonly()
  readonly loading = this._loading.asReadonly()
  readonly error = this._error.asReadonly()

  async load(restaurantId: string): Promise<void> {
    this._loading.set(true)
    this._error.set(null)
    try {
      this._tables.set(await firstValueFrom(this.service.getAll(restaurantId)))
    } catch {
      this._error.set('No se pudieron cargar las mesas.')
    } finally {
      this._loading.set(false)
    }
  }

  async changeStatus(restaurantId: string, id: string, status: TableStatus): Promise<void> {
    try {
      const updated = await firstValueFrom(this.service.changeStatus(restaurantId, id, status))
      this._tables.update(list => list.map(t => t.id === id ? updated : t))
    } catch {
      this._error.set('No se pudo cambiar el estado de la mesa.')
    }
  }

  startPolling(restaurantId: string): void {
    this.stopPolling()
    this.load(restaurantId)
    this.polling = setInterval(() => this.load(restaurantId), 30000)
  }

  stopPolling(): void {
    if (this.polling) {
      clearInterval(this.polling)
      this.polling = null
    }
  }
}
