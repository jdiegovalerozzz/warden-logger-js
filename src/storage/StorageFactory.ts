import { ILogStorage } from './interfaces';
import { MemoryStorage } from './MemoryStorage';
import { SqliteStorage } from './SqliteStorage';
import { PostgresStorage } from './PostgresStorage'; 

export class StorageFactory {
  static create(strategy: string = 'memory', config: any = {}): ILogStorage {
    switch (strategy.toLowerCase()) {
      case 'sqlite':
        return new SqliteStorage(config);
      case 'postgres':      
      case 'postgresql':
        return new PostgresStorage(config);
      case 'memory':
      default:
        return new MemoryStorage(config);
    }
  }
}