import { Request, Response } from 'express';
import { ILogStorage, DashboardMetrics } from '../storage/interfaces';

export class MonitoringController {
  private storage: ILogStorage;
  
  private cachedMetrics: DashboardMetrics | null = null;
  private lastCacheTime: number = 0;
  private readonly CACHE_DURATION_MS = 30 * 1000; // 30 secs (Default)

  constructor(storage: ILogStorage) {
    this.storage = storage;
  }

  // Logic to get metrics WITH CACHE
  public getMetrics = async (req: Request, res: Response) => {
    try {
      const now = Date.now();

      if (this.cachedMetrics && (now - this.lastCacheTime < this.CACHE_DURATION_MS)) {
        res.setHeader('X-Warden-Cache', 'HIT');
        return res.json(this.cachedMetrics);
      }

      // If expired, recalculate (May take a while)
      // Default: last 1 hour (60 mins)
      const metrics = await this.storage.getMetrics(60);
      
      // Cache the result
      this.cachedMetrics = metrics;
      this.lastCacheTime = now;

      res.setHeader('X-Warden-Cache', 'MISS');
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