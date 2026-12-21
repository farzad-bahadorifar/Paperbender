import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';
import { logger } from './app/services/logger';

bootstrapApplication(App, appConfig)
  .catch(() => logger.error('app.bootstrap_failed'));
