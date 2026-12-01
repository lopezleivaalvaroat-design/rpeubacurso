import type { Request, Response, NextFunction } from 'express'
import { toPublicTable } from '@models/table.model.js'
import type { TableService } from '@services/table.service.js'

export class TableController {
    constructor(private readonly tableService: TableService) {}

    create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const table = await this.tableService.create(req.params.restaurantId as string, {
                number: req.body.number,
                description: req.body.description ?? null,
                capacity: req.body.capacity
            })
            res.status(201).json(table)
        } catch (error) {
            next(error)
        }
    }

    getAll = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            res.status(200).json(await this.tableService.findByRestaurantId(req.params.restaurantId as string))
        } catch (error) {
            next(error)
        }
    }

    update = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const table = await this.tableService.update(req.params.restaurantId as string, req.params.id as string, {
                number: req.body.number,
                description: req.body.description ?? null,
                capacity: req.body.capacity
            })
            res.status(200).json(table)
        } catch (error) {
            next(error)
        }
    }

    changeStatus = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const table = await this.tableService.changeStatus(req.params.restaurantId as string, req.params.id as string, req.body.status)
            res.status(200).json(table)
        } catch (error) {
            next(error)
        }
    }

    getAvailable = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const tables = await this.tableService.findAvailable(req.params.restaurantId as string, Number(req.query.people))
            res.status(200).json(tables.map(toPublicTable))
        } catch (error) {
            next(error)
        }
    }

    occupy = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const table = await this.tableService.occupy(req.params.restaurantId as string, req.params.id as string, (req as any).user.id)
            res.status(200).json(toPublicTable(table))
        } catch (error) {
            next(error)
        }
    }

    redeem = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const table = await this.tableService.redeem(req.params.restaurantId as string, req.body.reservationCode, (req as any).user.id)
            res.status(200).json(toPublicTable(table))
        } catch (error) {
            next(error)
        }
    }

    mine = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const table = await this.tableService.findMine(req.params.restaurantId as string, (req as any).user.id)
            res.status(200).json(toPublicTable(table))
        } catch (error) {
            next(error)
        }
    }

    listPublic = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const tables = await this.tableService.findByRestaurantId(req.params.restaurantId as string)
            res.status(200).json(tables.map(toPublicTable))
        } catch (error) {
            next(error)
        }
    }

    lookupReservation = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const table = await this.tableService.lookupReservation(req.params.restaurantId as string, req.body.reservationCode)
            res.status(200).json(toPublicTable(table))
        } catch (error) {
            next(error)
        }
    }
}
