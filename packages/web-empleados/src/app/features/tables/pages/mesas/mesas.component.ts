import { Component, inject, OnDestroy, OnInit } from '@angular/core'
import { AuthStore } from '@resttek/web-shared'
import { TableStore } from '../../store/table.store'
import { OrderStore } from '../../../orders/store/order.store'
import { TableStatus } from '../../models/table.model'

@Component({
  selector: 'app-mesas',
  standalone: true,
  templateUrl: './mesas.component.html',
  styleUrl: './mesas.component.css'
})
export class MesasComponent implements OnInit, OnDestroy {
  private readonly authStore = inject(AuthStore)
  readonly tableStore = inject(TableStore)
  readonly orderStore = inject(OrderStore)

  readonly statuses: TableStatus[] = ['libre', 'ocupada', 'reservada']

  ngOnInit(): void {
    const restaurantId = this.authStore.user()?.restaurantId
    if (restaurantId) {
      this.tableStore.startPolling(restaurantId)
      this.orderStore.startPolling(restaurantId)
    }
  }

  ngOnDestroy(): void {
    this.tableStore.stopPolling()
    this.orderStore.stopPolling()
  }

  onStatusChange(tableId: string, status: string): void {
    const restaurantId = this.authStore.user()?.restaurantId
    if (restaurantId) this.tableStore.changeStatus(restaurantId, tableId, status as TableStatus)
  }

  ordersOf(tableId: string) {
    return this.orderStore.orders().filter(order => order.tableId === tableId)
  }

  pendingItems(order: { items: { status: string }[] }): number {
    return order.items.filter(item => item.status !== 'entregado').length
  }
}
