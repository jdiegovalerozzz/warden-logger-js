import { MemoryStorage } from '../src/storage/MemoryStorage';
import { LogEntry } from '../src/storage/interfaces';
import { v4 as uuidv4 } from 'uuid';

describe('MemoryStorage Strategy', () => {
  let storage: MemoryStorage;

  beforeEach(() => {
    storage = new MemoryStorage({ max_records: 10 });
    storage.connect();
  });

  afterEach(() => {
    storage.disconnect();
  });

  test('should save and retrieve logs', async () => {
    const entry: LogEntry = {
      id: uuidv4(),
      timestamp: new Date(),
      level: 'info',
      message: 'Test log',
      method: 'GET',
      path: '/test',
      full_url: '/test',
      status_code: 200,
      latency_ms: 10
    };

    await storage.saveLog(entry);

    const result = await storage.getLogs({}, 10);
    expect(result.data.length).toBe(1);
    expect(result.data[0]?.message).toBe('Test log');
  });

  test('should respect max_records limit', async () => {
    // We insert 15 logs, but max_records is set to 10
    for (let i = 0; i < 15; i++) {
      await storage.saveLog({
        id: uuidv4(),
        timestamp: new Date(),
        level: 'info',
        message: `Log ${i}`,
        method: 'GET',
        path: '/',
        full_url: '/',
        status_code: 200,
        latency_ms: 5
      } as LogEntry);
    }

    const result = await storage.getLogs({}, 20);
    expect(result.data.length).toBe(10); // Should only remain the last 10 logs
  });
});