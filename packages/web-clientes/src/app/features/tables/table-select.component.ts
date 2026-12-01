import { Component, computed, inject, OnInit, signal } from '@angular/core'
import { ActivatedRoute, Router, RouterLink } from '@angular/router'
import { TableService } from '../../core/services/table.service'
import { RestaurantService } from '../../core/services/restaurant.service'
import { CartStore } from '../../core/store/cart.store'
import { Table } from '../../core/models/table.model'
import { Restaurant } from '../../core/models/restaurant.model'

type Mode = 'elegir' | 'reserva'
type Origin = 'elegir' | 'reserva' | 'mia'

const TABLE_WIDTHS: Record<number, number> = { 1: 56, 2: 76, 3: 92, 4: 108, 6: 148, 8: 188 }
const STATE_LABELS = { libre: 'Libre', reservada: 'Reservada', ocupada: 'Ocupada' }

@Component({
  selector: 'app-table-select',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './table-select.component.html',
  styleUrl: './table-select.component.css'
})
export class TableSelectComponent implements OnInit {
  private readonly route = inject(ActivatedRoute)
  private readonly router = inject(Router)
  private readonly tableService = inject(TableService)
  private readonly restaurantService = inject(RestaurantService)
  private readonly cartStore = inject(CartStore)

  readonly chips = [
    { value: 0, label: 'Todas' }, { value: 1, label: '1' }, { value: 2, label: '2' }, { value: 3, label: '3' },
    { value: 4, label: '4' }, { value: 5, label: '5' }, { value: 6, label: '6+' }
  ]
  readonly mode = signal<Mode>('elegir')
  readonly people = signal(0)
  readonly tables = signal<Table[]>([])
  readonly loadingTables = signal(true)
  readonly selectedId = signal<string | null>(null)
  readonly origin = signal<Origin | null>(null)
  readonly restaurant = signal<Restaurant | null>(null)
  readonly loading = signal(false)
  readonly error = signal<string | null>(null)
  code = ''
  readonly resError = signal(false)
  readonly reservation = signal<Table | null>(null)

  readonly selected = computed(() => this.tables().find(t => t.id === this.selectedId()) ?? null)
  readonly summary = computed(() => `${this.tables().length} mesas · ${this.tables().filter(t => t.status === 'libre').length} libres`)
  readonly freeLabel = computed(() => {
    const free = this.tables().filter(t => t.status === 'libre' && this.matches(t)).length
    const people = this.people()
    const peopleText = people ? ` para ${people === 6 ? '6 o más' : people} ${people === 1 ? 'persona' : 'personas'}` : ''
    return `${free} ${free === 1 ? 'mesa libre' : 'mesas libres'}${peopleText}`
  })
  readonly emptyHint = computed(() => this.mode() === 'elegir'
    ? 'Toca una mesa libre del plano para elegirla.'
    : 'Valida tu código y te asignaremos la mesa reservada.')

  get restaurantId(): string {
    return this.route.snapshot.paramMap.get('id')!
  }

  ngOnInit(): void {
    this.restaurantService.getById(this.restaurantId).subscribe({ next: (r) => this.restaurant.set(r), error: () => {} })
    this.loadTables()
    this.loadMine()
  }

  onCode(value: string): void {
    this.code = value.toUpperCase()
    this.resError.set(false)
  }

  validateCode(): void {
    if (!this.code.trim()) {
      this.resError.set(true)
      return
    }
    this.tableService.lookupReservation(this.restaurantId, this.code).subscribe({
      next: (table) => {
        this.reservation.set(table)
        this.selectedId.set(table.id)
        this.origin.set('reserva')
        this.resError.set(false)
      },
      error: () => {
        this.reservation.set(null)
        this.selectedId.set(null)
        this.origin.set(null)
        this.resError.set(true)
      }
    })
  }

  private loadMine(): void {
    this.tableService.mine(this.restaurantId).subscribe({
      next: (table) => {
        this.selectedId.set(table.id)
        this.origin.set('mia')
      },
      error: () => {}
    })
  }

  loadTables(): void {
    this.tableService.getAll(this.restaurantId).subscribe({
      next: (tables) => {
        this.tables.set(tables)
        this.loadingTables.set(false)
      },
      error: () => {
        this.error.set('No se pudieron cargar las mesas. Inténtalo de nuevo.')
        this.loadingTables.set(false)
      }
    })
  }

  matches(table: Table): boolean {
    return this.people() === 0 || table.capacity >= this.people()
  }

  isSelected(table: Table): boolean {
    return this.selectedId() === table.id
  }

  isSelectable(table: Table): boolean {
    return this.mode() === 'elegir' && this.origin() !== 'mia' && table.status === 'libre' && this.matches(table)
  }

  isDimmed(table: Table): boolean {
    if (this.isSelected(table)) return false
    return this.mode() === 'elegir' ? !this.matches(table) : this.selectedId() !== null
  }

  look(table: Table): string {
    return this.isSelected(table) ? 'mine' : table.status
  }

  stateLabel(table: Table): string {
    return this.isSelected(table) ? 'Tu mesa' : STATE_LABELS[table.status]
  }

  width(table: Table): number {
    return TABLE_WIDTHS[table.capacity] ?? Math.min(188, 40 + table.capacity * 18)
  }

  topSeats(table: Table): number[] {
    return Array.from({ length: Math.ceil(table.capacity / 2) }, (_, i) => i)
  }

  bottomSeats(table: Table): number[] {
    return Array.from({ length: Math.floor(table.capacity / 2) }, (_, i) => i)
  }

  capLabel(table: Table): string {
    return `Hasta ${table.capacity} ${table.capacity === 1 ? 'persona' : 'personas'}`
  }

  ariaLabel(table: Table): string {
    return `Mesa ${table.number}, ${table.capacity} ${table.capacity === 1 ? 'persona' : 'personas'}, ${this.stateLabel(table)}`
  }

  originLabel(): string {
    const origin = this.origin()
    if (origin === 'reserva') return `Reserva ${this.code}`
    if (origin === 'mia') return 'Ya la tenías ocupada'
    return 'Elegida en sala'
  }

  setMode(mode: Mode): void {
    if (mode === this.mode()) return
    this.mode.set(mode)
    this.clearSelection()
    if (mode === 'reserva') this.people.set(0)
  }

  pickPeople(value: number): void {
    this.people.set(value)
    const selected = this.selected()
    if (this.origin() === 'elegir' && selected && value !== 0 && selected.capacity < value) this.clearSelection()
  }

  pickTable(table: Table): void {
    if (!this.isSelectable(table)) return
    this.selectedId.set(table.id)
    this.origin.set('elegir')
  }

  clearSelection(): void {
    if (this.origin() === 'mia') return
    this.selectedId.set(null)
    this.origin.set(null)
    this.reservation.set(null)
    this.error.set(null)
    if (this.mode() === 'reserva') this.code = ''
  }

  continueToMenu(): void {
    const table = this.selected()
    if (!table) return
    if (this.origin() === 'mia') {
      this.goToMenu(table)
      return
    }
    this.loading.set(true)
    const request$ = this.origin() === 'reserva'
      ? this.tableService.redeem(this.restaurantId, this.code)
      : this.tableService.occupy(this.restaurantId, table.id)
    request$.subscribe({
      next: (occupied) => this.goToMenu(occupied),
      error: (err) => this.handleError(err)
    })
  }

  private goToMenu(table: Table): void {
    this.cartStore.setTable(this.restaurantId, table.id, table.number)
    this.router.navigate(['/restaurants', this.restaurantId])
  }

  private handleError(err: any): void {
    this.loading.set(false)
    const name = err.error?.error
    if (name === 'ClientAlreadyHasTableError') {
      this.error.set('Ya tienes otra mesa ocupada. Pide al personal que la libere antes de elegir otra.')
    } else if (name === 'TableNotAvailableError') {
      this.error.set('Esa mesa acaba de ocuparse. Elige otra.')
      this.clearSelection()
      this.loadTables()
    } else if (name === 'ReservationNotFoundError') {
      this.error.set('Tu reserva ya no es válida. Pide ayuda al personal.')
      this.clearSelection()
      this.loadTables()
    } else {
      this.error.set('No se pudo asignar la mesa. Inténtalo de nuevo.')
    }
  }
}
