/**
 * Environment configuration management
 * Loads and validates environment variables using Joi
 */

import dotenv from 'dotenv';
import Joi from 'joi';
import path from 'path';
import fs from 'fs';

// Load environment variables from .env file
dotenv.config();

/**
 * Environment validation schema
 */
const envSchema = Joi.object({
  // Apify Configuration
  APIFY_API_TOKEN: Joi.string()
    .required()
    .min(30)
    .description('Apify API token for Reddit data scraping')
    .messages({
      'string.empty': 'APIFY_API_TOKEN cannot be empty',
      'string.min': 'APIFY_API_TOKEN must be at least 30 characters long',
      'any.required': 'APIFY_API_TOKEN is required. Get your token at https://apify.com/storage'
    }),
  APIFY_ACTOR_ID: Joi.string()
    .default('3XedXIRBcjfKrnsDJ')
    .description('Apify Reddit Scraper Pro Actor ID'),

  // Qwen3 API Configuration
  QWEN3_API_KEY: Joi.string()
    .default('sk-2c5a1c23614049849dbe12886b766fb2')
    .description('Qwen3 API key for AI analysis'),
  QWEN3_BASE_URL: Joi.string()
    .default('https://dashscope.aliyuncs.com/compatible-mode/v1')
    .description('Qwen3 API base URL'),
  QWEN3_MODEL: Joi.string()
    .default('qwen-plus')
    .description('Qwen3 model name'),

  // Database Configuration
  DATABASE_PATH: Joi.string()
    .default('./data/database/insight.db')
    .description('Path to SQLite database file'),

  // Server Configuration
  PORT: Joi.number()
    .default(3000)
    .min(1)
    .max(65535)
    .description('Port number for web server'),
  NODE_ENV: Joi.string()
    .valid('development', 'production', 'test')
    .default('development')
    .description('Application environment'),
  HOST: Joi.string()
    .default('localhost')
    .description('Host address for web server'),

  // Logging Configuration
  LOG_LEVEL: Joi.string()
    .valid('error', 'warn', 'info', 'debug')
    .default('info')
    .description('Logging level'),
  LOG_DIR: Joi.string()
    .default('./logs')
    .description('Directory for log files'),

  // Cache Configuration
  CACHE_TTL: Joi.number()
    .default(3600)
    .description('Cache time-to-live in seconds'),

  // Security Configuration
  API_KEY: Joi.string()
    .optional()
    .description('Optional API key for web API authentication'),
  CORS_ORIGIN: Joi.string()
    .default('*')
    .description('CORS origin setting'),

  // Data directories
  DATA_DIR: Joi.string()
    .default('./data')
    .description('Root data directory'),
  EXPORT_DIR: Joi.string()
    .default('./data/exports')
    .description('Directory for exported reports'),
  CACHE_DIR: Joi.string()
    .default('./data/cache')
    .description('Directory for cached data'),
  TEMP_DIR: Joi.string()
    .default('./data/temp')
    .description('Directory for temporary files'),

}).unknown()
  .messages({
    'any.unknown': 'Unknown environment variable: {{#child}}'
  });

/**
 * Validation result
 */
const { value: envVars, error } = envSchema.validate(process.env, {
  abortEarly: false,
  stripUnknown: true,
  convert: true
});

/**
 * Handle validation errors
 */
if (error) {
  const errorMessage = `Environment configuration validation error:\n${error.details
    .map(detail => `  - ${detail.message}`)
    .join('\n')}`;

  throw new Error(errorMessage);
}

/**
 * Ensure required directories exist
 */
function ensureDirectories() {
  const dirs = [
    envVars.LOG_DIR,
    envVars.DATA_DIR,
    envVars.EXPORT_DIR,
    envVars.CACHE_DIR,
    envVars.TEMP_DIR,
    path.dirname(envVars.DATABASE_PATH)
  ];

  dirs.forEach(dir => {
    const fullDir = path.resolve(process.cwd(), dir);
    if (!fs.existsSync(fullDir)) {
      fs.mkdirSync(fullDir, { recursive: true });
    }
  });
}

// Initialize directories
ensureDirectories();

/**
 * Application configuration object
 */
export const config = {
  // Apify configuration
  apify: {
    apiToken: envVars.APIFY_API_TOKEN,
    actorId: envVars.APIFY_ACTOR_ID,
  },

  // Qwen3 API configuration
  qwen3: {
    apiKey: envVars.QWEN3_API_KEY,
    baseUrl: envVars.QWEN3_BASE_URL,
    model: envVars.QWEN3_MODEL,
  },

  // Database configuration
  database: {
    path: path.resolve(envVars.DATABASE_PATH),
  },

  // Server configuration
  server: {
    port: envVars.PORT,
    host: envVars.HOST,
    env: envVars.NODE_ENV as 'development' | 'production' | 'test',
    apiKey: envVars.API_KEY,
    corsOrigin: envVars.CORS_ORIGIN,
  },

  // Logging configuration
  logging: {
    level: envVars.LOG_LEVEL as 'error' | 'warn' | 'info' | 'debug',
    dir: path.resolve(envVars.LOG_DIR),
  },

  // Cache configuration
  cache: {
    ttl: envVars.CACHE_TTL,
    dir: path.resolve(envVars.CACHE_DIR),
  },

  // Data directories
  directories: {
    data: path.resolve(envVars.DATA_DIR),
    exports: path.resolve(envVars.EXPORT_DIR),
    cache: path.resolve(envVars.CACHE_DIR),
    temp: path.resolve(envVars.TEMP_DIR),
  },

  // Application info
  app: {
    name: 'Insight',
    version: '1.0.0',
    isDevelopment: envVars.NODE_ENV === 'development',
    isProduction: envVars.NODE_ENV === 'production',
    isTest: envVars.NODE_ENV === 'test',
  },
} as const;

/**
 * Type-safe config export
 */
export type AppConfig = typeof config;

/**
 * Get config value helper
 */
export function getConfig<K extends keyof AppConfig>(key: K): AppConfig[K] {
  return config[key];
}
