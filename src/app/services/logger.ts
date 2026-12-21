type WarningEvent =
  | 'storage.read_failed'
  | 'storage.invalid_snapshot'
  | 'storage.write_failed'
  | 'storage.verify_failed'
  | 'edge.daily_failed'
  | 'edge.score_failed'
  | 'edge.leaderboard_failed';

// Only fixed event names and HTTP status codes cross the logging boundary.
function emit(level: 'warn' | 'error', event: string, status?: number): void {
  try {
    const httpStatus = typeof status === 'number' && Number.isInteger(status) &&
      status >= 100 && status <= 599 ? status : undefined;
    console[level](JSON.stringify({ timestamp: new Date().toISOString(), level, event, httpStatus }));
  } catch {
    // Diagnostic output must never interrupt a match or its persistence.
  }
}

export const logger = {
  warn(event: WarningEvent, status?: number): void {
    emit('warn', event, status);
  },
  error(event: 'app.bootstrap_failed'): void {
    emit('error', event);
  },
};
