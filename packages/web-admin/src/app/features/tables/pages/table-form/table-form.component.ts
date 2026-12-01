import { Component, ElementRef, inject, OnInit, signal, viewChild } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { ActivatedRoute, Router, RouterLink } from '@angular/router'
import { LucideAngularModule } from 'lucide-angular'
import { TableStore } from '../../store/table.store'

@Component({
  selector: 'app-table-form',
  standalone: true,
  imports: [FormsModule, RouterLink, LucideAngularModule],
  templateUrl: './table-form.component.html',
  styleUrl: './table-form.component.css'
})
export class TableFormComponent implements OnInit {
  private readonly store = inject(TableStore)
  private readonly route = inject(ActivatedRoute)
  private readonly router = inject(Router)

  readonly errorAlert = viewChild<ElementRef<HTMLElement>>('errorAlert')
  readonly numberInput = viewChild<ElementRef<HTMLInputElement>>('numberInput')
  readonly capacityInput = viewChild<ElementRef<HTMLInputElement>>('capacityInput')

  isEditing = false
  tableId: string | null = null
  restaurantId = ''
  loading = signal(false)
  error = signal<string | null>(null)
  submitted = signal(false)

  form = { number: null as number | null, description: '', capacity: null as number | null }

  get pageTitle(): string {
    return this.isEditing ? 'Editar mesa' : 'Nueva mesa'
  }

  get listUrl(): string {
    return `/restaurants/${this.restaurantId}/tables`
  }

  get numberInvalid(): boolean {
    return !Number.isInteger(this.form.number) || (this.form.number ?? 0) < 1
  }

  get capacityInvalid(): boolean {
    return !Number.isInteger(this.form.capacity) || (this.form.capacity ?? 0) < 1
  }

  ngOnInit(): void {
    this.restaurantId = this.route.parent?.snapshot.params['restaurantId'] ?? ''
    const id = this.route.snapshot.paramMap.get('id')
    if (id && this.restaurantId) {
      this.isEditing = true
      this.tableId = id
      this.loadTable(id)
    }
  }

  private async loadTable(id: string): Promise<void> {
    this.loading.set(true)
    try {
      if (this.store.tables().length === 0) await this.store.loadByRestaurant(this.restaurantId)
      const found = this.store.tables().find(t => t.id === id)
      if (found) {
        this.form = { number: found.number, description: found.description ?? '', capacity: found.capacity }
      }
    } catch {
      this.error.set('No se pudo cargar la mesa.')
    } finally {
      this.loading.set(false)
    }
  }

  async onSubmit(): Promise<void> {
    this.submitted.set(true)
    this.error.set(null)
    if (this.numberInvalid) return this.numberInput()?.nativeElement.focus()
    if (this.capacityInvalid) return this.capacityInput()?.nativeElement.focus()

    this.loading.set(true)
    const dto = {
      number: this.form.number as number,
      description: this.form.description.trim() || null,
      capacity: this.form.capacity as number
    }
    try {
      if (this.isEditing && this.tableId) {
        await this.store.update(this.restaurantId, this.tableId, dto)
      } else {
        await this.store.create(this.restaurantId, dto)
      }
      this.router.navigate(['/restaurants', this.restaurantId, 'tables'])
    } catch (err: any) {
      this.error.set(err?.error?.message ?? 'Error al guardar la mesa.')
      setTimeout(() => this.errorAlert()?.nativeElement.focus())
    } finally {
      this.loading.set(false)
    }
  }
}
