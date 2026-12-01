import { Router } from 'express'
import { TableController } from '@controllers/table.controller.js'
import { dbConfig } from '@config/database.js'
import { SqliteTableRepository } from '@repositories/table.repository.js'
import { TableService } from '@services/table.service.js'
import { authenticate, authorize, restrictToOwnRestaurant } from '@shared/infrastructure/http/middlewares.js'

export const tableRepository = new SqliteTableRepository(dbConfig)
export const tableService = new TableService(tableRepository)
const tableController = new TableController(tableService)

const router = Router({ mergeParams: true })

router.post('/', authenticate, authorize(['admin']), restrictToOwnRestaurant, tableController.create)
router.get('/', authenticate, authorize(['admin', 'manager', 'camarero']), restrictToOwnRestaurant, tableController.getAll)
router.put('/:id', authenticate, authorize(['admin']), restrictToOwnRestaurant, tableController.update)
router.patch('/:id/status', authenticate, authorize(['admin', 'manager', 'camarero']), restrictToOwnRestaurant, tableController.changeStatus)
router.get('/mine', authenticate, authorize(['cliente']), tableController.mine)
router.post('/reservation', authenticate, authorize(['cliente']), tableController.lookupReservation)
router.post('/redeem', authenticate, authorize(['cliente']), tableController.redeem)
router.post('/:id/occupy', authenticate, authorize(['cliente']), tableController.occupy)

export default router
