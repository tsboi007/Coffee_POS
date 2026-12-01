import { testDatabaseUrl } from './test-db-url';

process.env.DATABASE_URL = testDatabaseUrl();
process.env.JWT_SECRET = 'test-jwt-secret';
process.env.PARTNER_API_KEY = 'test-partner-key';
// Many logins per user across a test file; the brute-force test lowers this on its own app.
process.env.LOGIN_RATE_LIMIT = '1000';
process.env.SEPAY_WEBHOOK_SECRET = 'test-sepay-webhook-secret';
