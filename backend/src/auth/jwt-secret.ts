const DEV_SECRET = 'dev-secret-change-me';

/** JWT secret from env. In production a missing or weak secret stops the app from starting. */
export function jwtSecret(env: NodeJS.ProcessEnv = process.env): string {
  const secret = env.JWT_SECRET;
  if (env.NODE_ENV === 'production') {
    if (!secret || secret === DEV_SECRET || secret.length < 32) {
      throw new Error('JWT_SECRET must be set to a random string of at least 32 characters in production');
    }
    return secret;
  }
  return secret || DEV_SECRET;
}
