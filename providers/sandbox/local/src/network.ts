import { networkInterfaces } from 'node:os';

import { isThere, must } from './engines.ts';
import type { Engine } from './engines.ts';
import { startContainer } from './start.ts';
import type { NewContainer } from './start.ts';

/** Addresses that only a network of somebody reaches, and never the internet. */
export const PRIVATE_NETWORKS = [
  '10.0.0.0/8',
  '100.64.0.0/10',
  '169.254.0.0/16',
  '172.16.0.0/12',
  '192.168.0.0/16',
  '198.18.0.0/15',
] as const;

/**
 * Refuses each private address and each address of this computer. The internet stays open, and so
 * does port 53 of the name server. The arguments are `first` or `again`, and the addresses of this
 * computer.
 * It reads the name servers only at the first start, when no command of the agent has run. Later the
 * agent can have changed that file, so without the kept ones all name servers stay closed. They are in
 * `/tmp`, because nobody can write to `/` in Podman. No command of the agent runs in this container.
 * This is a packet filter, because a program can go around a route. The image has no `nft`, so
 * this asks the kernel itself (nfnetlink). All rules come at once, or none.
 */
const CLOSE = `
import ipaddress, os, socket, struct, sys
PRIVATE = ${JSON.stringify(PRIVATE_NETWORKS)}
SERVERS = "/tmp/servers"
TABLE, CHAIN = b"udon\\0", b"output\\0"
IPV4, IPV6, NFTABLES = 2, 10, 10
NEW_TABLE, DELETE_TABLE, NEW_CHAIN, NEW_RULE = 0, 2, 3, 6

def number(value):
    return struct.pack(">I", value)

def pack(*attributes):
    data = b""
    for kind, value in attributes:
        if isinstance(value, list):
            kind, value = kind | 0x8000, pack(*value)
        data += struct.pack("=HH", len(value) + 4, kind) + value + bytes(-len(value) % 4)
    return data

def message(kind, flags, count, family, resource, body=b""):
    return struct.pack("=IHHIIBBH", len(body) + 20, kind, flags | 1, count, 0, family, 0, socket.htons(resource)) + body

def same(value):
    return ("cmp", [(1, number(1)), (2, number(0)), (3, [(1, value)])])

def load(base, offset, length):
    return ("payload", [(1, number(1)), (2, number(base)), (3, number(offset)), (4, number(length))])

def about(key):
    return ("meta", [(1, number(1)), (2, number(key))])

def to(net):
    mask = ("bitwise", [(1, number(1)), (2, number(1)), (3, number(4)),
        (4, [(1, net.netmask.packed)]), (5, [(1, bytes(4))])])
    return [load(1, 16, 4), mask, same(net.network_address.packed)]

ACCEPT = ("immediate", [(1, number(0)), (2, [(2, [(1, number(1))])])])
REFUSE = ("reject", [(1, number(0)), (2, bytes([1]))])

START, *OWN = sys.argv[1:]
if START == "first":
    found = [line.split()[1] for line in open("/etc/resolv.conf") if line.startswith("nameserver")]
    with open(SERVERS, "w") as file:
        file.write("\\n".join(found))
kept = next((path for path in (SERVERS, "/servers") if os.path.exists(path)), os.devnull)
servers = [ipaddress.ip_address(line.strip()) for line in open(kept) if line.strip()]
servers = [ipaddress.ip_network(server) for server in servers if server.version == 4]

rules = [[about(7), same(b"lo".ljust(16, b"\\0")), ACCEPT]]
for server in servers:
    for protocol in (socket.IPPROTO_UDP, socket.IPPROTO_TCP):
        rules.append([*to(server), about(16), same(bytes([protocol])),
            load(2, 2, 2), same(struct.pack(">H", 53)), ACCEPT])
for net in [*PRIVATE, *OWN]:
    rules.append([*to(ipaddress.ip_network(net)), REFUSE])

def closed(family, rules):
    table = pack((1, TABLE))
    yield family, NEW_TABLE, table
    yield family, DELETE_TABLE, table
    yield family, NEW_TABLE, table
    yield family, NEW_CHAIN, pack((1, TABLE), (3, CHAIN), (4, [(1, number(3)), (2, number(0))]), (5, number(1)), (7, b"filter\\0"))
    for rule in rules:
        parts = [(1, [(1, name.encode() + b"\\0"), (2, data)]) for name, data in rule]
        yield family, NEW_RULE, pack((1, TABLE), (2, CHAIN), (4, parts))

# Nobody needs IPv6 here, and some engines give it. So all of it is closed.
steps = [*closed(IPV4, rules), *closed(IPV6, [rules[0], [REFUSE]])]
batch = message(0x10, 0, 0, 0, NFTABLES)
for count, (family, kind, body) in enumerate(steps, 1):
    batch += message(NFTABLES << 8 | kind, 0x4 | (0 if kind == DELETE_TABLE else 0xC00 if kind == NEW_RULE else 0x400), count, family, 0, body)
batch += message(0x11, 0, 0, 0, NFTABLES)

kernel = socket.socket(socket.AF_NETLINK, socket.SOCK_RAW, 12)
kernel.settimeout(5)
kernel.send(batch)
waiting = set(range(1, len(steps) + 1))
while waiting:
    answer = kernel.recv(65536)
    while answer:
        size, _, _, count, _, code = struct.unpack_from("=IHHIIi", answer)
        if code != 0:
            raise OSError(-code, f"Rule {count}: {os.strerror(-code)}")
        waiting.discard(count)
        answer = answer[size + 3 & ~3:]
`;

/** Podman cannot delete a container while another one still uses its network. */
const LINGER_SECONDS = 5;

/** Only this container may change the network. No command of the agent ever runs in it. */
const LIMITS = [
  '--cap-drop',
  'ALL',
  '--cap-add',
  'NET_ADMIN',
  '--security-opt',
  'no-new-privileges',
] as const;

/** The sandbox gets the network of the other container, and no right to send raw packets. */
export function joinNetwork(sandbox: string): readonly string[] {
  return ['--network', `container:${nameOf(sandbox)}`, '--cap-drop', 'NET_RAW'];
}

/**
 * Starts a second container that owns the network of the sandbox, and closes the computer to it.
 * The sandbox starts after that. The agent can change every program in the sandbox, so rules that
 * come later would come too late.
 */
export async function createNetwork(
  engine: Engine,
  sandbox: string,
  { image, isTemporary }: Pick<NewContainer, 'image' | 'isTemporary'>,
): Promise<void> {
  const name = nameOf(sandbox);
  await startContainer(engine, {
    image,
    isTemporary,
    lingerSeconds: LINGER_SECONDS,
    options: ['--init', '--name', name, ...engine.network, ...LIMITS],
    script: 'true',
  });
  await close(engine, name, 'first');
}

/** The rules are gone after a stop. Gives false when the network itself is gone. */
export async function wakeNetwork(engine: Engine, sandbox: string): Promise<boolean> {
  const name = nameOf(sandbox);
  if (!(await isThere(engine, name))) {
    return false;
  }
  await must(engine, ['start', name]);
  await close(engine, name, 'again');
  return true;
}

export function nameOf(sandbox: string): string {
  return `${sandbox}-network`;
}

async function close(engine: Engine, name: string, start: 'again' | 'first'): Promise<void> {
  const own = Object.values(networkInterfaces())
    .flatMap((addresses) => addresses ?? [])
    .filter(({ family, internal }) => family === 'IPv4' && !internal)
    .map(({ address }) => address);
  await must(engine, ['exec', name, 'python3', '-c', CLOSE, start, ...own]);
}
