import appConfig from './app.config';
import databaseConfig from './database.config';
import loggingConfig from './logging.config';

/**
 * Aggregates all `registerAs` config factories for ConfigModule.forRoot({ load: [...] }).
 * swagger.config.ts is intentionally excluded � it exports a setup function,
 * not a config namespace, and is called directly from main.ts.
 */
export default [appConfig, databaseConfig, loggingConfig];
