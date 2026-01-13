import * as fs from "fs";
import * as path from "path";
import { fileURLToPath } from "url";
import * as yaml from "yaml";
import { appConfigSchema, type AppConfig } from "@shared/config";
import { ZodError } from "zod";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const CONFIG_FILE_PATH = path.join(__dirname, "config", "app-config.yaml");

class ConfigService {
  private config: AppConfig | null = null;
  private lastLoadTime: number = 0;
  private readonly cacheDurationMs = 60000;

  async load(forceReload = false): Promise<AppConfig> {
    const now = Date.now();
    
    if (!forceReload && this.config && (now - this.lastLoadTime) < this.cacheDurationMs) {
      return this.config;
    }

    try {
      const fileContent = fs.readFileSync(CONFIG_FILE_PATH, "utf-8");
      const parsed = yaml.parse(fileContent);
      
      const validated = appConfigSchema.parse(parsed);
      
      this.config = validated;
      this.lastLoadTime = now;
      
      console.log(`[config] Loaded app configuration v${validated.version}`);
      return validated;
    } catch (error) {
      if (error instanceof ZodError) {
        console.error("[config] Validation errors:", error.errors);
        throw new Error(`Configuration validation failed: ${error.errors.map(e => e.message).join(", ")}`);
      }
      if ((error as NodeJS.ErrnoException).code === "ENOENT") {
        console.warn("[config] Config file not found, using defaults");
        const defaultConfig = appConfigSchema.parse({});
        this.config = defaultConfig;
        this.lastLoadTime = now;
        return defaultConfig;
      }
      throw error;
    }
  }

  async get(): Promise<AppConfig> {
    if (!this.config) {
      return this.load();
    }
    return this.config;
  }

  async getSection<K extends keyof AppConfig>(section: K): Promise<AppConfig[K]> {
    const config = await this.get();
    return config[section];
  }

  async save(newConfig: Partial<AppConfig>, updatedBy?: string): Promise<AppConfig> {
    const currentConfig = await this.load(true);
    
    const mergedConfig = {
      ...currentConfig,
      ...newConfig,
      lastUpdated: new Date().toISOString(),
      updatedBy: updatedBy || "system",
    };

    const validated = appConfigSchema.parse(mergedConfig);

    const existingContent = fs.existsSync(CONFIG_FILE_PATH) 
      ? fs.readFileSync(CONFIG_FILE_PATH, "utf-8") 
      : "";
    
    const headerComments = existingContent
      .split("\n")
      .filter(line => line.startsWith("#"))
      .slice(0, 4)
      .join("\n");

    const yamlContent = yaml.stringify(validated, {
      indent: 2,
      lineWidth: 120,
    });

    const finalContent = headerComments 
      ? `${headerComments}\n\n${yamlContent}`
      : yamlContent;

    fs.writeFileSync(CONFIG_FILE_PATH, finalContent, "utf-8");

    this.config = validated;
    this.lastLoadTime = Date.now();

    console.log(`[config] Configuration updated by ${updatedBy || "system"}`);
    
    return validated;
  }

  async updateSection<K extends keyof AppConfig>(
    section: K, 
    data: AppConfig[K], 
    updatedBy?: string
  ): Promise<AppConfig> {
    const currentConfig = await this.load(true);
    
    const updatedConfig: AppConfig = {
      ...currentConfig,
      [section]: data,
      lastUpdated: new Date().toISOString(),
      updatedBy: updatedBy || "system",
    };

    const validated = appConfigSchema.parse(updatedConfig);

    const existingContent = fs.existsSync(CONFIG_FILE_PATH) 
      ? fs.readFileSync(CONFIG_FILE_PATH, "utf-8") 
      : "";
    
    const headerComments = existingContent
      .split("\n")
      .filter(line => line.startsWith("#"))
      .slice(0, 4)
      .join("\n");

    const yamlContent = yaml.stringify(validated, {
      indent: 2,
      lineWidth: 120,
    });

    const finalContent = headerComments 
      ? `${headerComments}\n\n${yamlContent}`
      : yamlContent;

    fs.writeFileSync(CONFIG_FILE_PATH, finalContent, "utf-8");

    this.config = validated;
    this.lastLoadTime = Date.now();

    console.log(`[config] Section '${section}' updated by ${updatedBy || "system"}`);
    
    return validated;
  }

  validate(config: unknown): { valid: boolean; errors?: string[] } {
    try {
      appConfigSchema.parse(config);
      return { valid: true };
    } catch (error) {
      if (error instanceof ZodError) {
        return { 
          valid: false, 
          errors: error.errors.map(e => `${e.path.join(".")}: ${e.message}`) 
        };
      }
      return { valid: false, errors: ["Unknown validation error"] };
    }
  }

  clearCache(): void {
    this.config = null;
    this.lastLoadTime = 0;
  }
}

export const configService = new ConfigService();
