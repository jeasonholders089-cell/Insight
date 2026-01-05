/**
 * Logger configuration
 * Uses Winston for structured logging with file rotation
 */

import winston from 'winston';
import path from 'path';
import fs from 'fs';
import { config } from './env';

/**
 * Sensitive data patterns to redact from logs
 */
const SENSITIVE_PATTERNS = [
  /api[_-]?token["\s:=]+["']?[\w-]+["']?/gi,
  /password["\s:=]+["']?[\w-]+["']?/gi,
  /authorization["\s:=]+["']?[\w-]+["']?/gi,
  /bearer[\s]+[\w-]+/gi,
  /apify_api_[\w]+/gi,
  /sk-[\w]+/gi,  // OpenAI API keys
];

/**
 * Sanitize message to remove sensitive information
 */
function sanitize(message: string): string {
  let sanitized = message;
  SENSITIVE_PATTERNS.forEach(pattern => {
    sanitized = sanitized.replace(pattern, '[REDACTED]');
  });
  return sanitized;
}

/**
 * Sanitize object to remove sensitive information
 */
function sanitizeObject(obj: any): any {
  if (typeof obj === 'string') {
    return sanitize(obj);
  }

  if (Array.isArray(obj)) {
    return obj.map(item => sanitizeObject(item));
  }

  if (obj !== null && typeof obj === 'object') {
    const sanitized: any = {};
    for (const [key, value] of Object.entries(obj)) {
      // Skip known sensitive keys
      if (/token|password|secret|key|authorization/i.test(key)) {
        sanitized[key] = '[REDACTED]';
      } else {
        sanitized[key] = sanitizeObject(value);
      }
    }
    return sanitized;
  }

  return obj;
}

/**
 * Custom format that sanitizes sensitive data
 */
const sanitizeFormat = winston.format.printf(({
  level,
  message,
  timestamp,
  ...meta
}) => {
  const sanitizedMessage = sanitize(String(message));
  const sanitizedMeta = Object.keys(meta).length > 0
    ? sanitizeObject(meta)
    : '';

  return `${timestamp} [${level.toUpperCase()}]: ${sanitizedMessage} ${
    Object.keys(sanitizedMeta).length ? JSON.stringify(sanitizedMeta) : ''
  }`;
});

/**
 * Create Winston logger instance
 */
export const logger = winston.createLogger({
  level: config.logging.level,
  format: winston.format.combine(
    winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    winston.format.errors({ stack: true }),
    sanitizeFormat
  ),
  transports: [
    // Error log file - only errors and warnings
    new winston.transports.File({
      filename: path.join(config.logging.dir, 'error.log'),
      level: 'error',
      maxsize: 5 * 1024 * 1024, // 5MB
      maxFiles: 5,
      tailable: true,
    }),

    // Combined log file - all logs
    new winston.transports.File({
      filename: path.join(config.logging.dir, 'app.log'),
      maxsize: 10 * 1024 * 1024, // 10MB
      maxFiles: 5,
      tailable: true,
    }),
  ],

  // Handle exceptions and rejections
  exceptionHandlers: [
    new winston.transports.File({
      filename: path.join(config.logging.dir, 'exceptions.log'),
    }),
  ],
  rejectionHandlers: [
    new winston.transports.File({
      filename: path.join(config.logging.dir, 'rejections.log'),
    }),
  ],
});

/**
 * Add console transport in development
 */
if (config.app.isDevelopment) {
  logger.add(new winston.transports.Console({
    format: winston.format.combine(
      winston.format.colorize(),
      winston.format.timestamp({ format: 'HH:mm:ss' }),
      winston.format.printf(({ level, message, timestamp, ...meta }) => {
        const sanitizedMessage = sanitize(String(message));
        const sanitizedMeta = Object.keys(meta).length > 0
          ? sanitizeObject(meta)
          : '';

        return `${timestamp} ${level}: ${sanitizedMessage} ${
          Object.keys(sanitizedMeta).length ? JSON.stringify(sanitizedMeta) : ''
        }`;
      })
    ),
  }));
}

/**
 * Stream for Morgan HTTP logger
 */
export const stream = {
  write: (message: string) => {
    logger.info(message.trim());
  },
};

/**
 * Create a child logger with additional context
 */
export function createChildLogger(context: string) {
  return logger.child({ context });
}

/**
 * Log with context helper
 */
export function logWithContext(level: string, context: string, message: string, meta?: any) {
  logger.log(level, message, { context, ...meta });
}
