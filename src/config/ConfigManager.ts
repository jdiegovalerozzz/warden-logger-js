import fs from "fs";
import path from "path";
import { z } from "zod";
import { DEFAULT_CONFIG } from "./defaults";

const WardenSchema = z.object({
  storage: z
    .object({
      strategy: z
        .enum(["memory", "sqlite", "postgres", "postgresql"])
        .default("memory"),
      config: z.record(z.string(), z.any()).optional(),
      
      retention_hours: z.number().default(24),       
      cleanup_interval_minutes: z.number().default(60) 
    })
    .optional(),

  capture: z
    .object({
      capture_body: z.boolean().default(true),
      request_headers: z.boolean().default(true),
      exclude_paths: z.array(z.string()).default([]),
      mask_fields: z.array(z.string()).optional(),
    })
    .optional(),

  monitoring: z
    .object({
      enabled: z.boolean().default(true),
      endpoint: z.string().default("/warden"),
      auth: z
        .object({
          enabled: z.boolean().default(false),
          username: z.string().optional(),
          password: z.string().optional(),
        })
        .optional(),
    })
    .optional(),
});

export type WardenConfigInput = z.input<typeof WardenSchema>;
export type WardenConfigParsed = z.output<typeof WardenSchema>;

export class ConfigManager {
  private config: WardenConfigParsed;

  constructor(manualConfig?: WardenConfigInput) {
    const fileConfig = this.loadConfigFile();

    const merged = {
      ...DEFAULT_CONFIG,
      ...fileConfig,
      ...manualConfig,
      storage: {
        ...DEFAULT_CONFIG.storage,
        ...fileConfig?.storage,
        ...manualConfig?.storage,
      },
      capture: {
        ...DEFAULT_CONFIG.capture,
        ...fileConfig?.capture,
        ...manualConfig?.capture,
      },
      monitoring: {
        ...DEFAULT_CONFIG.monitoring,
        ...fileConfig?.monitoring,
        ...manualConfig?.monitoring,
      },
    };

    const result = WardenSchema.safeParse(merged);

    if (!result.success) {
      console.error("[Warden] Configuration Error:", result.error.format());
      this.config = WardenSchema.parse(DEFAULT_CONFIG);
    } else {
      this.config = result.data;
    }
  }

  private loadConfigFile(): any {
    try {
      const configPath = path.join(process.cwd(), "logger.config.json");
      if (fs.existsSync(configPath)) {
        console.log("[Warden] Loaded config from logger.config.json");
        const fileContent = fs.readFileSync(configPath, "utf-8");
        return JSON.parse(fileContent);
      }
    } catch (error) {
      console.warn(
        "[Warden] Failed to read logger.config.json, using defaults."
      );
    }
    return {};
  }

  public get() {
    return this.config;
  }
}