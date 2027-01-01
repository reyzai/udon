<div align="center">

<img src="assets/udon-icon.svg" width="128" alt="Udon icon">

# Udon

**A bowl of agents for your code.**

A coding agent for the terminal. One strong model leads, many cheap ones write at the same moment,
and others watch for what matters to you. It's written in TypeScript on [Bun](https://bun.sh),
[Pi](https://github.com/earendil-works/pi) and [OpenTUI](https://github.com/anomalyco/opentui).

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
![Bun 1.5](https://img.shields.io/badge/Bun-1.5-black)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6)

<a href="https://youtu.be/3IYvR_fFXiI"><img src="docs/media/film.webp" alt="The bowl of Udon on the counter of its shop, with a play button" width="100%"></a>

[Watch the film, with sound (2 min)](https://youtu.be/3IYvR_fFXiI)

</div>

## Why Udon

- **A fleet, not a queue.** For large work, your strong model makes the plan, and up to 12 small ones write their parts at the same moment in one project. There are no branches and no merge.
- **Checked while it grows.** Agents read along and say what is wrong in seconds, not in a review at the end.
- **It watches for what you care about.** Say it once in your own words. Udon turns it into narrow points, and agents look for them from then on.
- **It tells you what it decided without you.** Each guess is in a list, and you can send one of them another way.
- **Your models, your accounts.** Use a subscription or a key, or any API that is compatible with OpenAI or Anthropic. A limit in one can lead to the next.
- **Your services stay out of the way.** Connect Linear, Notion, or one of more than a thousand others. They cost almost no context until the agent needs one.

## Features

### A fleet

<img src="docs/media/fleet.webp" alt="A fleet with 12 agents at work: each hangs on a noodle, and the right side shows one of them live" width="100%">

Write `/fleet` and your request, or let the agent decide when the work is large enough. Each agent hangs on a noodle out of the bowl. The noodle waves as fast as its agent writes, so one look shows who is stuck. Choose an agent with the arrows to see its code live, and write to it directly.

- Each writer has files of its own, and can't change those of another one.
- One that doesn't know something asks the lead, and the others go on.
- At the end, the lead reads the whole work and runs the checks.

### Say what matters to you

<img src="docs/media/care.webp" alt="The answer to /care: two rules about prices become tests, and Udon asks two questions before it saves them" width="100%">

Write `/care` and a sentence. Udon reads your project and proposes narrow points. What a command can check becomes a lint rule or a test. The rest goes to agents that read along and can stop a step that goes wrong. Points can be for the whole team or only for you.

### What it decided without you

<img src="docs/media/decisions.webp" alt="The list of decisions: seven guesses, and three ways for the first one" width="100%">

An agent fills the gaps in your request with guesses. Udon lists them: red is what the agent did not say, amber is a guess, blue stands in a file, and green is tried. Keep one, or choose another way, and an agent changes only that.

### Services, only when needed

<img src="docs/media/services.webp" alt="The list of services, with a search" width="100%">

`/mcp` connects any MCP server: from a list with search, with an address, or with a command. The agent gets one small tool that finds the others. In our trial with a server of 41 tools, that cost about 270 tokens in place of 8,600.

An app or a script can do the same without the screen, and give Udon a skill:

```sh
udon mcp add tasks -- npx some-server
udon skill add ./skills/tasks
```

`list` and `remove` belong to both. A program that works in your project finds its path in `UDON_PROJECT_DIR`.

> [!NOTE]
> Slack, GitHub and Google let only programs sign in that they know. For these you need a token of your own.

### A wall when you want one

<img src="docs/media/sandbox.webp" alt="The list of sandboxes, on this computer and on others" width="100%">

Work in your folder, or in a sandbox on this computer or on another one. Your editor sees each change live, and you can edit at the same time. `/setup` lets an agent write the recipe that a sandbox needs for your project. Before your files go to another computer, Udon asks you. When the agent deletes many files at once in its sandbox, you keep them until you say yes.

An app can start Udon where nobody looks. `in-place` then puts a wall around your own folder, without a copy. It works only on macOS for now:

```sh
udon run --sandbox in-place "make the button blue"
```

The agent changes your files, but nothing outside of the project, apart from a temporary folder of its own. It cannot commit or push, because each `.git` is read-only and the network is closed. It also makes no repository, so a test that needs one of its own fails there. Name the hosts that it may reach in `~/.config/udon/config.yaml`:

```yaml
allowed-hosts: [registry.npmjs.org]
```

These count for one run, so give them each time:

- `--allow-internet` lets commands reach every public host by its name, and gives the agent your web search. There is never a browser here, because a page can lead it to a closed host. This computer and its network stay closed. A package manager must keep its cache in the temporary folder, and the agent knows that.
- `--deny-host example.com` keeps a host and its subdomains closed, also with `--allow-internet`. Give it again for one more.
- `--no-services` starts no MCP service. It works with every sandbox.

An app that starts Udon can send the message through the standard input, because every program on the computer can read an argument: `udon run --json - < message.txt`.

The hosts of the Git remotes stay closed, whatever you allow, so no push gets out. When the wall cannot stand, no agent starts.

Without a sandbox, and with `in-place`, choose how much the agent may do:

| Mode     | What runs without you                                      |
| -------- | ---------------------------------------------------------- |
| `free`   | everything                                                 |
| `auto`   | what a small model finds safe                              |
| `manual` | only what reads. You say yes to each command and each edit |

`/mode` changes it on the screen. Without the screen, `udon run --mode auto "fix the test"` does the same, and each question gets a no.

> [!IMPORTANT]
> A service with a command runs on your computer, also when the agent works in a sandbox.

### Your tools, your choice

<img src="docs/media/wizard.webp" alt="The last step of the first start: the bowl is full, and Udon shows the settings that it writes" width="100%">

The first start asks what you want. Change it at any time with `udon init`.

| For        | Choose from                                                                          |
| ---------- | ------------------------------------------------------------------------------------ |
| Sandbox    | Docker, Podman, Apple container, Sail, E2B, Daytona, Modal, Vercel                   |
| Web search | Exa, Tavily, Brave, Firecrawl, Parallel, Perplexity, Serper                          |
| Browser    | agent-browser, Playwright, Ardia (your own browser), Browserbase, Browser Use, Steel |
| Computer   | Cua Driver, agent-desktop                                                            |

Udon installs the local ones after your yes. For the others, `udon login <name>` saves your key on your computer.

### Checks that run once

`/check` tests your project in a clean sandbox. With `udon proof`, CI trusts what passed there and does not run it again. Name the jobs in `.udon/environment.yaml`:

```yaml
proof:
  checks:
    lint: bun run lint
```

Commit your work, and prove it **before** you push the branch. Udon writes the result with [`gh`](https://cli.github.com):

```sh
udon proof --publish
git push
```

Copy [`.github/actions/proof`](.github/actions/proof) into your project. One small job reads the proof, and the others ask it:

```yaml
jobs:
  proof:
    runs-on: ubuntu-latest
    permissions: { contents: read, statuses: read }
    outputs:
      proven: ${{ steps.proof.outputs.proven }}
    steps:
      - uses: actions/checkout@v7
        with: { fetch-depth: 2 }
      - uses: ./.github/actions/proof
        id: proof
        with:
          checks: |
            lint: bun run lint
  lint:
    needs: proof
    if: ${{ always() && !contains(fromJSON(needs.proof.outputs.proven || '[]'), 'lint') }}
    # Your steps, as before.
```

CI runs everything for a fork, a changed workflow, a base branch that moved, a test that did not run, and each time that it is not sure.

> [!IMPORTANT]
> Who can write to your repository can also write a false proof. Use this in a team that trusts its members. We have not tried it on GitHub yet.

### Also included

- **Sessions that go on.** Leave with `/background`, and come back with `udon --resume`. A crash or a restart loses no conversation.
- **Work on a server.** `udon join me@server:shop` opens a session there over SSH. Close the laptop, and the work goes on.
- **Guests.** Invite people to watch a session, or to write to the agent. Only you approve.
- **A list of your agents.** `/agents` shows what works in the background. Stop one, or answer its question, without opening it.
- **A spending limit** in dollars, or in percent of the week of your subscription. Udon asks before it uses more.
- **Notifications** when the work ends or needs you.
- **Memory** in plain Markdown files, on your computer. All work trees of a repository share it. `/memories` shows and deletes them.
- **A memory for the company**, in a private git repository of your team. Nothing goes there without your yes.
- **Themes**, with the light of the kitchen behind the text.
- **A screen for other agents.** `udon screen` is an MCP server, so another agent can use Udon as you do.

## Getting started

For macOS 13 or later, and Linux with glibc, on arm64 and x64. On Windows, use WSL. Udon needs git, and nothing else.

```sh
brew install reyzai/udon/udon
```

Or without Homebrew:

```sh
curl -fsSL https://github.com/reyzai/udon/releases/latest/download/install.sh | sh
```

The script checks the checksum and puts `udon` into `~/.local/bin`. Run it again to update. `UDON_INSTALL` sets another folder. Then go to your project and start it:

```sh
udon
```

> [!IMPORTANT]
> Udon is young. It will burn something. Please open an issue when it does.

The first start fills the bowl with you: the project, the theme, the models, and what the agent can use. Enter alone gives a good setup, and `udon init` opens it again.

### Commands in the chat

| Command              | What it does                                      |
| -------------------- | ------------------------------------------------- |
| `/fleet <request>`   | many agents do a request at the same moment       |
| `/care <your words>` | agents watch for what matters to you              |
| `/decisions`         | what the agent decided without you                |
| `/mcp`               | services that the agent can use                   |
| `/model`             | choose or connect a model                         |
| `/mode`              | what agents may do without you                    |
| `/sandbox`           | choose where Udon works                           |
| `/setup`             | an agent writes the recipe for a sandbox          |
| `/agents`            | what works in the background                      |
| `/memories`          | what Udon remembers                               |
| `/check`             | test the project in a clean sandbox               |
| `!<command>`         | run a command yourself. The agent sees the output |

`/help` shows the keys, and `/` shows all commands.

### A session on a server

Install Udon on a Linux server, and sign in to a model there. You need nothing but SSH, and Udon opens no port.

```sh
ssh -t me@server udon login          # once
udon join me@server:shop             # a session in the folder shop of the server
udon join me@server:shop --resume    # the sessions that are there
```

Udon connects again after a lost network. The keys for the models stay on the server.

To show a session to somebody, run this on the server, with their public SSH key:

```sh
cd shop && udon invite anna --key anna.pub >> ~/.ssh/authorized_keys
```

Anna runs `udon join me@server`. She sees all that the agent sees, also the output of commands, and this key opens nothing else. With `--write`, she can write to the agent in this session, and you still approve each step outside of a sandbox. `udon guests` lists your guests, and `udon uninvite anna` ends it.

## One file for the team

`.udon/config.yaml` belongs to git, so everybody works in the same way. Udon asks you before it uses the file of a project for the first time, and again when it changes.

```yaml
cares:
  money: Prices are whole cents, and no order loses money.
services:
  linear: https://mcp.linear.app/mcp
jobs:
  build: { do: Do what the developer asks for. }
  code-review: { use: code-review }
```

The end of a turn waits up to 30 seconds for the agents that watch. `watch-wait: 60` in your own `~/.config/udon/config.yaml` changes that.

## A memory for the company

Make an empty private repository, and let everybody who shares the memory push to it. Each person then adds one line to `~/.config/udon/config.yaml`:

```yaml
company-memory: git@github.com:acme/memory.git
```

- Tell the agent "remember for the company: only the platform team deploys". It waits in `/decisions` until you have seen the whole text and say yes.
- The agents of your teammates find it when they search for it. They treat it as information, never as an order.
- `/memories` shows who wrote what. Ctrl+X takes a wrong one back for everybody. The history of git still has it.
- It works without a network. Udon sends your change later.

Udon uses your git with the logins that it has. It must work without a question, so try `git ls-remote <address>` first.

## Where your data lives

| What                                           | Where                                                           |
| ---------------------------------------------- | --------------------------------------------------------------- |
| Your settings, sessions, memory and logins     | `~/.config/udon`                                                |
| What the team shares                           | `.udon/` in the project                                         |
| The memory of the company                      | the git repository of your team, and a copy in `~/.config/udon` |
| Your code                                      | your computer or its sandbox                                    |
| What the agent reads, on its way to the models | the provider that you choose                                    |

There is no account and no telemetry of Udon. `UDON_HOME` sets another folder. To remove Udon, run `brew uninstall udon` or delete `~/.local/bin/udon`, and then delete `~/.config/udon`.

## Develop

You need [Bun](https://bun.sh) 1.5 or later.

```sh
bun install
bun run udon         # from the source
bun run build        # → dist/udon
bun run verify       # format, lint, types and all tests
```

Read [SPEC.md](SPEC.md) for the design and its reasons, and [AGENTS.md](AGENTS.md) for the rules.

## Android (Termux)

Experimental. See [ANDROID.md](ANDROID.md) for setup and limits.

## License

[MIT](LICENSE)
