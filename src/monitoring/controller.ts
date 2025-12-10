import { Request, Response } from 'express';
import { ILogStorage } from '../storage/interfaces';

export class MonitoringController {
  private storage: ILogStorage;

  constructor(storage: ILogStorage) {
    this.storage = storage;
  }

  public getMetrics = async (req: Request, res: Response) => {
    try {
      // Default: last hour (60 mins)
      const metrics = await this.storage.getMetrics(60);
      res.json(metrics);
    } catch (error) {
      console.error('[Warden] Error fetching metrics:', error);
      res.status(500).json({ error: 'Failed to fetch metrics' });
    }
  };

  public getLogs = async (req: Request, res: Response) => {
    try {
      const limit = parseInt(req.query.limit as string) || 50;
      const cursor = req.query.cursor as string;
      const has_error = req.query.has_error === 'true';

      const result = await this.storage.getLogs(
        { has_error },
        limit,
        cursor
      );

      res.json(result);
    } catch (error) {
      console.error('[Warden] Error fetching logs:', error);
      res.status(500).json({ error: 'Failed to fetch logs' });
    }
  };
}