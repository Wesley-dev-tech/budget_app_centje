import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';
import { prepare } from './app/platform/platform';

prepare()
  .then(() => bootstrapApplication(App, appConfig))
  .catch((err) => console.error(err));
