import { Router } from 'express'
import { TableController } from '@controllers/table.controller.js'
import { tableService } from '@routes/table.routes.js'

const tableController = new TableController(tableService)

const router = Router({ mergeParams: true })

router.get('/', tableController.listPublic)
router.get('/available', tableController.getAvailable)

export default router
