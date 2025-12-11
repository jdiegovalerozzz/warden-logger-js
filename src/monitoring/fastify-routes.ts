import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { ILogStorage, DashboardMetrics } from '../storage/interfaces';
import { getDashboardHtml } from './dashboard-template';

interface MonitoringConfig {
  auth?: {
    enabled?: boolean;
    username?: string;
    password?: string;
  };
}

let cachedMetrics: DashboardMetrics | null = null;
let lastCacheTime: number = 0;
const CACHE_DURATION_MS = 30 * 1000;

export const registerFastifyDashboard = async (
  fastify: FastifyInstance, 
  storage: ILogStorage, 
  config?: MonitoringConfig
) => {
  
  fastify.addHook('onRequest', async (request: FastifyRequest, reply: FastifyReply) => {
    if (!config?.auth?.enabled) return;

    const authHeader = request.headers.authorization;
    if (!authHeader) {
      reply.header('WWW-Authenticate', 'Basic realm="Warden Dashboard"');
      return reply.code(401).send('Authentication required');
    }

    const b64auth = authHeader.split(' ')[1] || '';
    const [login, password] = Buffer.from(b64auth, 'base64').toString().split(':');

    if (login !== config.auth.username || password !== config.auth.password) {
      reply.header('WWW-Authenticate', 'Basic realm="Warden Dashboard"');
      return reply.code(401).send('Invalid credentials');
    }
  });


  fastify.get('/', async (request, reply) => {
    reply.type('text/html').send(getDashboardHtml());
  });

  fastify.get('/api/metrics', async (request, reply) => {
    try {
      const now = Date.now();
      if (cachedMetrics && (now - lastCacheTime < CACHE_DURATION_MS)) {
        reply.header('X-Warden-Cache', 'HIT');
        return cachedMetrics;
      }

      const metrics = await storage.getMetrics(60);
      cachedMetrics = metrics;
      lastCacheTime = now;
      
      reply.header('X-Warden-Cache', 'MISS');
      return metrics;
    } catch (error) {
      request.log.error(error);
      return reply.code(500).send({ error: 'Failed to fetch metrics' });
    }
  });

  fastify.get('/api/requests', async (request: any, reply) => {
    try {
      const limit = parseInt(request.query.limit as string) || 50;
      const cursor = request.query.cursor as string;
      const has_error = request.query.has_error === 'true';

      const result = await storage.getLogs({ has_error }, limit, cursor);
      return result;
    } catch (error) {
      request.log.error(error);
      return reply.code(500).send({ error: 'Failed to fetch logs' });
    }
  });
};