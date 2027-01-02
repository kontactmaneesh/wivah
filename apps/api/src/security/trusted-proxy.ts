import { ServiceUnavailableException } from '@nestjs/common';

export function trustedProxyHops(nodeEnv: string | undefined, rawHops: string | undefined) {
  if (nodeEnv !== 'production') return 0;
  if (!rawHops || !/^[1-2]$/.test(rawHops)) {
    throw new ServiceUnavailableException('Trusted proxy configuration is invalid');
  }
  return Number(rawHops);
}
