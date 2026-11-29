import { NextRequest } from 'next/server';
import { getServerConfig } from '@/lib/env';

export const DEFAULT_MAX_BODY_BYTES = 16_384;

export class PayloadTooLargeError extends Error {
  constructor() {
    super('Request body exceeds maximum allowed size');
    this.name = 'PayloadTooLargeError';
  }
}

export class UnsupportedMediaTypeError extends Error {
  constructor() {
    super('Content-Type must be application/json');
    this.name = 'UnsupportedMediaTypeError';
  }
}

export function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  const realIp = request.headers.get('x-real-ip')?.trim();
  return (forwarded || realIp || 'local').slice(0, 64);
}

/**
 * Enforces same-origin (or configured APP_PUBLIC_BASE_URL) when browsers attach
 * an Origin header to mutating / state-dependent API requests.
 */
export function isSameOriginRequest(request: NextRequest): boolean {
  const originHeader = request.headers.get('origin');
  if (!originHeader) {
    return true;
  }
  try {
    const parsedRequestUrl = new URL(request.url);
    const allowedOrigins = new Set<string>([parsedRequestUrl.origin]);

    const hostHeader = request.headers.get('host')?.trim();
    if (hostHeader && !/[\s/?#@\\]/.test(hostHeader)) {
      allowedOrigins.add(
        new URL(`${parsedRequestUrl.protocol}//${hostHeader}`).origin
      );
      const forwardedProto = request.headers
        .get('x-forwarded-proto')
        ?.split(',')[0]
        ?.trim()
        .toLowerCase();
      if (forwardedProto === 'https' || forwardedProto === 'http') {
        allowedOrigins.add(new URL(`${forwardedProto}://${hostHeader}`).origin);
      }
    }

    const { appPublicOrigin } = getServerConfig();
    if (appPublicOrigin) {
      allowedOrigins.add(appPublicOrigin);
    }
    return allowedOrigins.has(new URL(originHeader).origin);
  } catch {
    return false;
  }
}

/**
 * Reads and parses JSON body with content-type validation and a strict UTF-8 byte-length cap.
 */
export async function readBoundedJsonBody<T>(
  request: NextRequest,
  maxBytes = DEFAULT_MAX_BODY_BYTES
): Promise<T> {
  const contentType = request.headers.get('content-type');
  if (contentType && !contentType.toLowerCase().includes('application/json')) {
    throw new UnsupportedMediaTypeError();
  }

  const contentLength = request.headers.get('content-length');
  if (contentLength && Number(contentLength) > maxBytes) {
    throw new PayloadTooLargeError();
  }

  const rawText = await request.text();
  if (Buffer.byteLength(rawText, 'utf8') > maxBytes) {
    throw new PayloadTooLargeError();
  }

  return JSON.parse(rawText) as T;
}
