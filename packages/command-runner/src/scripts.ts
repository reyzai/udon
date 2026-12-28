import type { CommandRequest } from '@udon/provider-api';

const MARK = 'UDON_COMMAND';
/** Without this last line, the command did not arrive as a whole. */
const END = '#end';

/** The script writes this to its error output when a stop can find the command. */
export const READY = 'udon-ready';

/**
 * Waits for the command, and then becomes it. So a stop finds it before the command starts.
 * When Udon dies first, the input ends without the last line, and nothing starts.
 */
const GATE = `
  echo ${READY} >&5
  exec 4>&- 5>&- 6<&-
  cat > run && [ "$(tail -n 1 run)" = "${END}" ] || exit 125
  exec sh "$1/run" < /dev/null
`;

/**
 * Gets the command on its input. The output of the command goes to a file without a name, so a
 * server in the background can write for ever and nothing waits for it. The exit code goes to the
 * error output, because the exit code of the engine can also mean that the engine failed.
 */
export const RUN = `
  mkdir -p "$1" && cd "$1" || exit 1
  output=$(mktemp) && exec 3< "$output" 4>> "$output" 5>&2 6<&0 && rm "$output" || exit 1
  (${MARK}="$2" setsid sh -c '${GATE}' udon "$1" <&6 >&4 2>&4 3<&-; echo $? > code.new; mv code.new code) &
  exec 4>&- 6<&-
  until [ -e code ]; do cat <&3; sleep 0.03; done
  cat <&3
  code=$(cat code)
  cd / && rm -rf "$1"
  echo "udon-exit:$code" >&2
`;

const FIND_ONE = `
  find_one() { grep -lzxF "${MARK}=$1" /proc/[0-9]*/environ 2> /dev/null | cut -d / -f 3; }
`;

/** Prints each handle of which something runs. */
export const FIND = `${FIND_ONE}
  for one; do [ -z "$(find_one "$one")" ] || echo "$one"; done
`;

/**
 * Asks everything of one command to end, then forces it. All of it stands still first. Else a shell
 * whose program ends before it gets its own signal goes on with its next step.
 */
export const STOP = `${FIND_ONE}
  end() { signal=$1; shift; kill -STOP "$@"; kill "$signal" "$@"; kill -CONT "$@"; } 2> /dev/null
  all=$(find_one "$1")
  [ -n "$all" ] || exit 0
  end -TERM $all
  for try in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20; do
    [ -n "$(find_one "$1")" ] || break
    sleep 0.1
  done
  while all=$(find_one "$1"); [ -n "$all" ]; do end -KILL $all; sleep 0.05; done
  echo stopped
`;

/** Writes the command as a script, because the list of processes shows the arguments to everybody. */
export function writeCommand({ command, cwd, env }: CommandRequest, handle: string): string {
  const variables = [...Object.entries(env), [MARK, handle] as const].flatMap(([name, value]) =>
    value === undefined ? [] : [quote(`${name}=${value}`)],
  );
  return [
    `cd ${quote(cwd)} || exit 1`,
    'shell=$(command -v bash || echo sh)',
    `exec env ${variables.join(' ')} "$shell" -c ${quote(command)}`,
    END,
    '',
  ].join('\n');
}

export function quote(text: string): string {
  return `'${text.replaceAll("'", String.raw`'\''`)}'`;
}
