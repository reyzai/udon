import { isIP } from 'node:net';

import type { SandboxManager } from '@anthropic-ai/sandbox-runtime';

import { PRIVATE_NETWORKS } from './network.ts';

type Start = Parameters<typeof SandboxManager.initialize>;

/** `localhost`, and each name under it. The point at the end is a form of the same name. */
const THIS_COMPUTER = /(?:^|\.)localhost\.?$/u;
/** IPv6 has one block for all private networks. */
const PRIVATE_IPV6 = 'fc00::/7';

export interface InPlaceNetwork {
  /** Hosts that the developer opened by name. */
  readonly allowedHosts: readonly string[];
  /** Opens every other public host too. */
  readonly hasInternet: boolean;
}

interface NetworkRules {
  /** Decides about a host that no list names. */
  readonly ask: Start[1];
  readonly rules: Start[0]['network'];
}

/** What a session in place reaches. A denied host stays closed, whatever else is open. */
export function openNetwork(
  { allowedHosts, hasInternet }: InPlaceNetwork,
  deniedHosts: readonly string[],
): NetworkRules {
  return {
    ask: async ({ host }) => {
      await Promise.resolve();
      return hasInternet && isPublicName(host);
    },
    rules: {
      allowedDomains: [...allowedHosts],
      deniedDomains: deniedHosts.flatMap((host) => withSubdomains(host)),
      // The one who owns a public name can let it lead to a private address.
      ...(hasInternet && { deniedResolvedAddresses: [...PRIVATE_NETWORKS, PRIVATE_IPV6] }),
    },
  };
}

/** A name without a point, such as `localhost`, is never open. So nobody has to deny it. */
function withSubdomains(host: string): readonly string[] {
  if (!host.includes('.')) {
    return [];
  }
  return host.startsWith('*.') || isIP(host) !== 0 ? [host] : [host, `*.${host}`];
}

/** A bare address says nothing about the host behind it, so it could be a denied one. */
function isPublicName(host: string): boolean {
  // This also knows the other forms of an address, for example `127.1`.
  const name = URL.parse(`http://${host}/`)?.hostname ?? '';
  return name.includes('.') && isIP(name) === 0 && !THIS_COMPUTER.test(name);
}
