// Small helpers shared by the Crew scripts.
import { DEFAULT_REGION } from './catalog.mjs';
export const EXIT = Object.freeze({ OK: 0, FAILED: 1, USAGE: 2, CREDENTIALS: 3, AWS: 4 });
/** Parses `--name value`, `--name=value` and bare flags. Positional arguments are returned in `_`. */
export function parseArgs(argv) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--') continue;
    if (!arg.startsWith('--')) {
      out._.push(arg);
      continue;
    }
    const eq = arg.indexOf('=');
    if (eq > -1) {
      out[arg.slice(2, eq)] = arg.slice(eq + 1);
    } else if (argv[i + 1] !== undefined && !argv[i + 1].startsWith('--')) {
      out[arg.slice(2)] = argv[(i += 1)];
    } else {
      out[arg.slice(2)] = true;
    }
  }
  return out;
}
export const regionOf = (env) => env.AWS_REGION || env.AWS_DEFAULT_REGION || DEFAULT_REGION;
const CREDENTIAL_ERRORS = new Set([
  'CredentialsProviderError',
  'ExpiredToken',
  'ExpiredTokenException',
  'InvalidClientTokenId',
  'UnrecognizedClientException',
  'InvalidSignatureException',
  'SignatureDoesNotMatch',
  'AuthFailure',
  'TokenRefreshRequired',
]);
export function isCredentialError(error) {
  if (!error) return false;
  if (CREDENTIAL_ERRORS.has(error.name)) return true;
  return /Could not load credentials|Unable to locate credentials/i.test(String(error.message ?? ''));
}
export const CREDENTIAL_HELP =
  'AWS credentials are missing, expired or invalid. Sign in with your read-only profile, for example: aws sso login --profile <profile>, then export AWS_PROFILE=<profile>. Never paste access keys into the repository or chat.';
