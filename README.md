# Winston Logger Config

Centralized logging configuration based on NestJS + Winston + DailyRotateFile.

## Requirements

```bash
npm install winston winston-daily-rotate-file nest-winston
```

## Usage

```typescript
// main.ts
import { WinstonModule } from 'nest-winston';
import { WinstonConfigFactory } from './infrastructure/config/winston.config';

const nodeEnv = process.env.NODE_ENV ?? 'development';
const app = await NestFactory.create(AppModule, {
  logger: WinstonModule.createLogger(WinstonConfigFactory(nodeEnv)),
});
```

## Transports

| Transport | File Path | Format | Purpose |
|---|---|---|---|
| Console | - | Colored (dev) / JSON (prod) | Development & container stdout |
| JSON DailyRotate | `logs/json/NexuS-%DATE%.json` | JSON | ELK / Grafana / monitoring |
| Pretty DailyRotate | `logs/pretty/NexuS-%DATE%.log` | Human-readable text | Manual review |

File rotation: daily, max 20 MB, 30 days retention, gzip archive.

## Log Levels

| Level | Priority | Color |
|---|---|---|
| fatal | 0 | Red bold |
| error | 1 | Red |
| warn | 2 | Yellow |
| info | 3 | Green |
| http | 4 | Cyan |
| debug | 5 | Blue |
| trace | 6 | Gray |

### Active Level by Environment

| NODE_ENV | Minimum Level |
|---|---|
| `production` | warn |
| `test` | error |
| `development` (default) | debug |

## Security: Sensitive Field Redaction

The following keys are automatically masked with `[REDACTED]`:

`authorization`, `cookie`, `set-cookie`, `x-api-key`, `password`, `secret`, `token`, `access_token`, `refresh_token`, `creditcard`, `ssn`

Additionally, any key containing `password`, `secret`, or `token` is also masked. Nested objects are scanned recursively.

## Helper Functions

### `getSystemMetaData()`

Returns system information (hostname, platform, CPU, memory, uptime). Results are cached for 5 seconds.

```typescript
import { getSystemMetaData } from './infrastructure/config/winston.config';

logger.log('Health check', getSystemMetaData());
```

### `getRequestMetaData(request)`

Extracts logging metadata from an Express request (user-agent, referer, content-type, accept-language, origin).

```typescript
import { getRequestMetaData } from './infrastructure/config/winston.config';

logger.log('Incoming request', getRequestMetaData(req));
```

### `SLOW_REQUEST_THRESHOLD_MS`

Slow request threshold (default: 3000ms). Exported for use in middleware/interceptors.

---

# Winston Logger Config (TR)

NestJS + Winston + DailyRotateFile tabanlı merkezi loglama yapılandırması.

## Gereksinimler

```bash
npm install winston winston-daily-rotate-file nest-winston
```

## Kullanım

```typescript
// main.ts
import { WinstonModule } from 'nest-winston';
import { WinstonConfigFactory } from './infrastructure/config/winston.config';

const nodeEnv = process.env.NODE_ENV ?? 'development';
const app = await NestFactory.create(AppModule, {
  logger: WinstonModule.createLogger(WinstonConfigFactory(nodeEnv)),
});
```

## Transportlar

| Transport | Dosya Yolu | Format | Amac |
|---|---|---|---|
| Console | - | Renkli (dev) / JSON (prod) | Gelistirme & container stdout |
| JSON DailyRotate | `logs/json/NexuS-%DATE%.json` | JSON | ELK / Grafana / monitoring |
| Pretty DailyRotate | `logs/pretty/NexuS-%DATE%.log` | Okunaklı metin | Manuel inceleme |

Dosya rotasyonu: gunluk, max 20 MB, 30 gun saklama, gzip arsiv.

## Log Seviyeleri

| Seviye | Oncelik | Renk |
|---|---|---|
| fatal | 0 | Kirmizi kalin |
| error | 1 | Kirmizi |
| warn | 2 | Sari |
| info | 3 | Yesil |
| http | 4 | Cyan |
| debug | 5 | Mavi |
| trace | 6 | Gri |

### Ortama Gore Aktif Seviye

| NODE_ENV | Minimum Seviye |
|---|---|
| `production` | warn |
| `test` | error |
| `development` (varsayilan) | debug |

## Guvenlik: Sensitive Field Redaction

Asagidaki key'leri iceren alanlar otomatik olarak `[REDACTED]` ile maskelenir:

`authorization`, `cookie`, `set-cookie`, `x-api-key`, `password`, `secret`, `token`, `access_token`, `refresh_token`, `creditcard`, `ssn`

Ayrica key icinde `password`, `secret` veya `token` gecen herhangi bir alan da maskelenir. Nested object'ler recursive olarak taranir.

## Yardimci Fonksiyonlar

### `getSystemMetaData()`

Sistem bilgilerini dondurur (hostname, platform, CPU, bellek, uptime). Sonuclar 5 saniye cache'lenir.

```typescript
import { getSystemMetaData } from './infrastructure/config/winston.config';

logger.log('Health check', getSystemMetaData());
```

### `getRequestMetaData(request)`

Express request'ten loglama icin metadata cikarir (user-agent, referer, content-type, accept-language, origin).

```typescript
import { getRequestMetaData } from './infrastructure/config/winston.config';

logger.log('Incoming request', getRequestMetaData(req));
```

### `SLOW_REQUEST_THRESHOLD_MS`

Yavas istek esigi (varsayilan: 3000ms). Middleware/interceptor'larda kullanilmak uzere export edilir.
