// src/storage/StorageFactory.ts
import { ILogStorage } from './interfaces';
import { MemoryStorage } from './MemoryStorage';
// import { SqliteStorage } from './SqliteStorage'; // Lo haremos luego

export class StorageFactory {
  static create(strategy: string = 'memory', config: any = {}): ILogStorage {
    switch (strategy.toLowerCase()) {
      case 'sqlite':
        console.warn('SQLite strategy not implemented yet, falling back to Memory');
        return new MemoryStorage(config); // Placeholder
      case 'postgres':
      case 'postgresql':
        console.warn('Postgres strategy not implemented yet, falling back to Memory');
        return new MemoryStorage(config); // Placeholder
      case 'memory':
      default:
        return new MemoryStorage(config);
    }
  }
}