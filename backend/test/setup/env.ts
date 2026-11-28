import { testDatabaseUrl } from './test-db-url';

process.env.DATABASE_URL = testDatabaseUrl();
process.env.JWT_SECRET = 'test-jwt-secret';
process.env.PARTNER_API_KEY = 'test-partner-key';
