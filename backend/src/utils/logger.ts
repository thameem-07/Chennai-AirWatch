type LogLevel = 'info' | 'warn' | 'error' | 'debug';

export class Logger {
  private secrets: string[];

  constructor(secrets: string[] = []) {
    this.secrets = secrets.filter((s) => s && s.length > 0);
  }

  private redact(input: unknown): unknown {
    if (typeof input === 'string') {
      let sanitized = input;
      for (const secret of this.secrets) {
        sanitized = sanitized.split(secret).join('[REDACTED]');
      }
      return sanitized;
    }
    if (Array.isArray(input)) {
      return input.map((item) => this.redact(item));
    }
    if (input && typeof input === 'object') {
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
        if (/api[-_]?key|authorization|secret|token/i.test(k)) {
          out[k] = '[REDACTED]';
        } else {
          out[k] = this.redact(v);
        }
      }
      return out;
    }
    return input;
  }

  private emit(level: LogLevel, message: string, meta?: Record<string, unknown>) {
    if (process.env.NODE_ENV === 'test' && level !== 'error') {
      return;
    }
    const payload: Record<string, unknown> = {
      timestamp: new Date().toISOString(),
      level,
      service: 'chennai-airwatch-backend',
      message: this.redact(message),
    };
    if (meta && Object.keys(meta).length > 0) {
      payload.meta = this.redact(meta);
    }
    const line = JSON.stringify(payload);
    if (level === 'error') {
      console.error(line);
    } else if (level === 'warn') {
      console.warn(line);
    } else {
      console.log(line);
    }
  }

  info(message: string, meta?: Record<string, unknown>) {
    this.emit('info', message, meta);
  }

  warn(message: string, meta?: Record<string, unknown>) {
    this.emit('warn', message, meta);
  }

  error(message: string, meta?: Record<string, unknown>) {
    this.emit('error', message, meta);
  }

  debug(message: string, meta?: Record<string, unknown>) {
    if (process.env.NODE_ENV !== 'production') {
      this.emit('debug', message, meta);
    }
  }
}
