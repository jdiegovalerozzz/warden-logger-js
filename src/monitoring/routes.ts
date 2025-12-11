import { Router, Request, Response, NextFunction } from "express";
import { ILogStorage } from "../storage/interfaces";
import { getDashboardHtml } from "./dashboard-template";
import { createAuthMiddleware } from "./auth";
import { MonitoringController } from "./controller";

interface MonitoringConfig {
  auth?: {
    enabled?: boolean;
    username?: string;
    password?: string;
  };
}

export const createMonitoringRouter = (
  storage: ILogStorage,
  config?: MonitoringConfig
) => {
  const router = Router();

  const controller = new MonitoringController(storage);

  router.use(createAuthMiddleware(config));

  router.get("/", (req: Request, res: Response, next: NextFunction) => {
    const path = req.originalUrl.split("?")[0] || "";
    if (path.endsWith("/")) {
      next();
    } else {
      res.redirect(req.originalUrl.replace(path, path + "/"));
    }
  });

  router.get("/", (req: Request, res: Response) => {
    res.setHeader("Content-Type", "text/html");
    res.send(getDashboardHtml());
  });

  router.get("/api/metrics", controller.getMetrics);
  router.get("/api/requests", controller.getLogs);

  return router;
};
