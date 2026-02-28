import * as winston from 'winston';
import 'winston-daily-rotate-file';
import * as os from 'os';

/* ═══════════════════════════════════════════════════════════════════════════════
 *  CONSTANTS
 * ═══════════════════════════════════════════════════════════════════════════════ */

export const SLOW_REQUEST_THRESHOLD_MS = 3000;

const SYSTEM_META_CACHE_TTL_MS = 5_000;

/* ═══════════════════════════════════════════════════════════════════════════════
 *  CUSTOM LOG LEVELS & COLORS
 * ═══════════════════════════════════════════════════════════════════════════════ */

export const customLogLevels = {
  levels: {
    fatal: 0,
    error: 1,
    warn: 2,
    info: 3,
    http: 4,
    debug: 5,
    trace: 6,
  },
  colors: {
    fatal: 'red bold',
    error: 'red',
    warn: 'yellow',
    info: 'green',
    http: 'cyan',
    debug: 'blue',
    trace: 'gray',
  },
} as const;

winston.addColors(customLogLevels.colors);

/* ═══════════════════════════════════════════════════════════════════════════════
 *  SENSITIVE FIELD REDACTION
 * ═══════════════════════════════════════════════════════════════════════════════ */

const SENSITIVE_KEYS = new Set([
  'authorization',
  'cookie',
  'set-cookie',
  'x-api-key',
  'password',
  'secret',
  'token',
  'access_token',
  'refresh_token',
  'creditcard',
  'ssn',
]);

const REDACTED = '[REDACTED]';

function isSensitiveKey(key: string): boolean {
  const lower = key.toLowerCase();
  return (
    SENSITIVE_KEYS.has(lower) ||
    lower.includes('password') ||
    lower.includes('secret') ||
    lower.includes('token')
  );
}

function redactObject(obj: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (isSensitiveKey(key)) {
      result[key] = REDACTED;
    } else if (
      value !== null &&
      typeof value === 'object' &&
      !Array.isArray(value)
    ) {
      result[key] = redactObject(value as Record<string, unknown>);
    } else {
      result[key] = value;
    }
  }
  return result;
}

const redactFormat = winston.format((info) => {
  const redacted = redactObject(info as unknown as Record<string, unknown>);
  return redacted as unknown as winston.Logform.TransformableInfo;
})();

/* ═══════════════════════════════════════════════════════════════════════════════
 *  LOG LEVEL BY ENVIRONMENT
 * ═══════════════════════════════════════════════════════════════════════════════ */

function resolveLogLevel(nodeEnv: string): string {
  switch (nodeEnv) {
    case 'production':
      return 'warn';
    case 'test':
      return 'error';
    default:
      return 'debug';
  }
}

/* ═══════════════════════════════════════════════════════════════════════════════
 *  FORMATS
 * ═══════════════════════════════════════════════════════════════════════════════ */

const INTERNAL_FIELDS = new Set(['stack', 'splat', 'service']);

const prettyFormat = winston.format.printf((info) => {
  const { timestamp, level, message, context, ...metaData } = info;

  const ts =
    typeof timestamp === 'string' ? timestamp : new Date().toISOString();
  const ctx = typeof context === 'string' ? context : 'Application';
  const msg = typeof message === 'string' ? message : JSON.stringify(message);

  const metaEntries = Object.entries(metaData)
    .filter(([key]) => !INTERNAL_FIELDS.has(key))
    .map(([key, value]) => {
      if (value === null || value === undefined) {
        return `  ├─ ${key}: `;
      }
      if (typeof value === 'object') {
        return `  ├─ ${key}: ${JSON.stringify(value)}`;
      }
      return `  ├─ ${key}: ${typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean' ? String(value) : JSON.stringify(value)}`;
    });

  const stackTrace = metaData['stack']
    ? `\n  └─ Stack: ${typeof metaData['stack'] === 'string' ? metaData['stack'].split('\n').join('\n     ') : JSON.stringify(metaData['stack'])}`
    : '';
  const separator = '─'.repeat(60);

  return `${separator}\n${ts} [${level.toUpperCase()}] [${ctx}]\n${msg}\n${metaEntries.join('\n')}${stackTrace}\n`;
});

const consoleFormat = winston.format.printf((info) => {
  const { timestamp, level, message, context, ...metaData } = info;

  const ts =
    typeof timestamp === 'string' ? timestamp : new Date().toISOString();
  const ctx = typeof context === 'string' ? context : 'NULL';
  const msg = typeof message === 'string' ? message : JSON.stringify(message);

  const filteredMeta = Object.fromEntries(
    Object.entries(metaData).filter(([key]) => !INTERNAL_FIELDS.has(key)),
  );

  const metaString = Object.keys(filteredMeta).length
    ? `\n${JSON.stringify(filteredMeta, null, 2)}`
    : '';

  return `[ NexuS - API v3 ] - ${ts} [ ${level} ] [ ${ctx} ] - ${msg}${metaString}`;
});

/* ═══════════════════════════════════════════════════════════════════════════════
 *  WINSTON CONFIG FACTORY
 *  ConfigService'ten alinan nodeEnv parametresi ile olusturulur.
 * ═══════════════════════════════════════════════════════════════════════════════ */

export function WinstonConfigFactory(nodeEnv: string): winston.LoggerOptions {
  const level = resolveLogLevel(nodeEnv);
  const isProduction = nodeEnv === 'production';

  return {
    levels: customLogLevels.levels,
    level,
    transports: [
      new winston.transports.Console({
        format: isProduction
          ? winston.format.combine(
              winston.format.timestamp(),
              winston.format.errors({ stack: true }),
              redactFormat,
              winston.format.json(),
            )
          : winston.format.combine(
              winston.format.timestamp(),
              winston.format.colorize({ all: true }),
              winston.format.errors({ stack: true }),
              redactFormat,
              consoleFormat,
            ),
      }),

      new winston.transports.DailyRotateFile({
        filename: 'logs/json/NexuS-%DATE%.json',
        datePattern: 'YYYY-MM-DD',
        zippedArchive: true,
        maxSize: '20m',
        maxFiles: '30d',
        format: winston.format.combine(
          winston.format.timestamp(),
          winston.format.errors({ stack: true }),
          redactFormat,
          winston.format.json(),
        ),
      }),

      new winston.transports.DailyRotateFile({
        filename: 'logs/pretty/NexuS-%DATE%.log',
        datePattern: 'YYYY-MM-DD',
        zippedArchive: true,
        maxSize: '20m',
        maxFiles: '30d',
        format: winston.format.combine(
          winston.format.timestamp(),
          winston.format.errors({ stack: true }),
          redactFormat,
          prettyFormat,
        ),
      }),
    ],
  };
}

/* ═══════════════════════════════════════════════════════════════════════════════
 *  SYSTEM METADATA (CACHED)
 * ═══════════════════════════════════════════════════════════════════════════════ */

interface SystemMetaData {
  hostname: string;
  platform: NodeJS.Platform;
  nodeVersion: string;
  cpuUsage: number;
  freemem: string;
  totalmem: string;
  uptime: string;
  timestamp: string;
}

let cachedSystemMeta: SystemMetaData | null = null;
let lastCacheTime = 0;

function collectSystemMeta(): SystemMetaData {
  return {
    hostname: os.hostname(),
    platform: os.platform(),
    nodeVersion: process.version,
    cpuUsage: os.loadavg()[0],
    freemem: `${Math.round(os.freemem() / 1024 / 1024)} MB`,
    totalmem: `${Math.round(os.totalmem() / 1024 / 1024)} MB`,
    uptime: `${Math.round(os.uptime() / 60)} min`,
    timestamp: new Date().toISOString(),
  };
}

export function getSystemMetaData(): SystemMetaData {
  const now = Date.now();
  if (!cachedSystemMeta || now - lastCacheTime > SYSTEM_META_CACHE_TTL_MS) {
    cachedSystemMeta = collectSystemMeta();
    lastCacheTime = now;
  }
  return cachedSystemMeta;
}

/* ═══════════════════════════════════════════════════════════════════════════════
 *  REQUEST METADATA
 * ═══════════════════════════════════════════════════════════════════════════════ */

export function getRequestMetaData(request: {
  headers: Record<string, string | string[] | undefined>;
  ip?: string;
  method?: string;
  url?: string;
}) {
  return {
    userAgent: request.headers['user-agent'] ?? 'Unknown',
    referer:
      request.headers['referer'] ?? request.headers['referrer'] ?? 'Direct',
    contentType: request.headers['content-type'] ?? 'None',
    acceptLanguage: request.headers['accept-language'] ?? 'Unknown',
    origin: request.headers['origin'] ?? 'Unknown',
  };
}
