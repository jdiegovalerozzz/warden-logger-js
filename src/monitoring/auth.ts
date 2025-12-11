import { Request, Response, NextFunction } from "express";

interface MonitoringConfig {
  auth?: {
    enabled?: boolean;
    username?: string;
    password?: string;
  };
}

export const createAuthMiddleware = (config?: MonitoringConfig) => {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!config?.auth?.enabled) {
      return next();
    }

    const authHeader = req.headers.authorization;

    if (!authHeader) {
      res.setHeader("WWW-Authenticate", 'Basic realm="Warden Dashboard"');
      return res.status(401).send("Authentication required");
    }

    const b64auth = authHeader.split(" ")[1] || "";
    const [login, password] = Buffer.from(b64auth, "base64")
      .toString()
      .split(":");

    if (login === config.auth.username && password === config.auth.password) {
      return next();
    }

    res.setHeader("WWW-Authenticate", 'Basic realm="Warden Dashboard"');
    return res.status(401).send("Invalid credentials");
  };
};
