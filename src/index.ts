// src/index.ts
import { StorageFactory } from './storage/StorageFactory';
import { expressMiddleware } from './middleware/express';
import { ILogStorage } from './storage/interfaces';

// Definimos la configuración global
export interface WardenConfig {
  storage?: {
    strategy: 'memory' | 'sqlite' | 'postgres';
    config?: any;
  };
  capture?: {
    capture_body?: boolean;
    exclude_paths?: string[];
  };
}

export class Warden {
  private storage: ILogStorage;
  private config: WardenConfig;

  constructor(config: WardenConfig = {}) {
    this.config = config;
    
    // Inicializamos la estrategia elegida
    this.storage = StorageFactory.create(
      config.storage?.strategy, 
      config.storage?.config
    );
    
    // Conectamos (aunque en memoria no hace mucho, en SQLite abrirá el archivo)
    this.storage.connect();
  }

  // Método principal para conectar con Express
  public middleware() {
    return expressMiddleware(this.storage, this.config.capture);
  }
}

export default Warden;