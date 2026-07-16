import { Request } from 'express';
import { UAParser } from 'ua-parser-js';

export interface RequestMeta {
  ip: string;
  userAgent: string;
  browser: string;
  os: string;
  deviceName: string;
}

/**
 * Extracts session/audit metadata from an incoming request:
 * - IP address
 * - Browser + OS, parsed from the User-Agent header via ua-parser-js
 * - deviceName: taken from an optional `X-Device-Name` header if the client
 *   supplies one (e.g. a mobile app reporting "Arham's iPhone"); otherwise
 *   falls back to a generated "Browser on OS" label, since a device's
 *   human-friendly name generally isn't recoverable from a User-Agent
 *   string alone.
 */
export function extractRequestMeta(req: Request): RequestMeta {
  const userAgent = req.headers['user-agent'] ?? '';
  const parser = new UAParser(userAgent);
  const browserName = parser.getBrowser().name ?? 'Unknown browser';
  const osName = parser.getOS().name ?? 'Unknown OS';

  const headerDeviceName = req.headers['x-device-name'];
  const deviceName =
    typeof headerDeviceName === 'string' && headerDeviceName.length > 0
      ? headerDeviceName
      : `${browserName} on ${osName}`;

  const ip =
    (req.headers['x-forwarded-for'] as string | undefined)
      ?.split(',')[0]
      ?.trim() ||
    req.socket?.remoteAddress ||
    req.ip ||
    'unknown';

  return {
    ip,
    userAgent,
    browser: browserName,
    os: osName,
    deviceName,
  };
}
