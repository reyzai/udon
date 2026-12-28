import { openOwnGit } from './record-of-files.ts';

const NO_REPOSITORY = 128;
/** `git@example.com:team/project.git`, the short form for ssh. */
const SHORT = /^(?:[^@/]+@)?(?<host>[^:/]+):/u;
const SSH_HOST = /^hostname (?<host>.+)$/mu;

interface Remote {
  readonly host: string;
  readonly isSsh: boolean;
}

/** Gives the hosts where a repository gets and sends commits, with the rules of git for addresses. */
export async function listRemoteHosts(folder: string): Promise<readonly string[]> {
  const { output } = await openOwnGit(folder)(['remote', '--verbose'], {
    answers: [0, NO_REPOSITORY],
  });
  const remotes = output
    .toString()
    .split('\n')
    .flatMap((line) =>
      readRemote(line.slice(line.indexOf('\t') + 1).replace(/ \([^)]*\).*$/u, '')),
    );
  const hosts = new Set(remotes.map(({ host }) => host));
  const names = new Set(remotes.filter(({ isSsh }) => isSsh).map(({ host }) => host));
  for (const found of await Promise.all([...names].map(async (name) => askSsh(name)))) {
    hosts.add(found);
  }
  return [...hosts];
}

/** Gives nothing for a folder of this computer. */
function readRemote(address: string): readonly Remote[] {
  if (address.includes('://')) {
    const { hostname = '', protocol = '' } = URL.parse(address) ?? {};
    return hostname === '' ? [] : [{ host: hostname, isSsh: protocol.includes('ssh') }];
  }
  const { host } = SHORT.exec(address)?.groups ?? {};
  return host === undefined ? [] : [{ host, isSsh: true }];
}

/** The developer can have a short name for a host in the settings of ssh. */
async function askSsh(name: string): Promise<string> {
  const ssh = Bun.which('ssh');
  if (ssh === null) {
    return name;
  }
  const child = Bun.spawn([ssh, '-G', '--', name], {
    stderr: 'ignore',
    stdin: 'ignore',
    stdout: 'pipe',
    windowsHide: true,
  });
  return SSH_HOST.exec(await child.stdout.text())?.groups?.['host'] ?? name;
}
