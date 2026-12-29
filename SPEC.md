# Udon

Udon is a coding-agent harness that one config file controls.
The developer describes the work. The main agent delegates it to specialist agents.
Advisors watch the work all the time. The developer approves at decision points.

Status: step 0 of the build order is complete. The rest is design. Small trials ran for the file layer ("Where the files live") and for Pi ("Test first").

## Decided by the user

- Udon is generic. No project-specific agent, rule or workflow goes into it.
- License: MIT. Our own team uses it first. Then we release it to everyone.
- Udon is provider independent. Each user picks a subscription or an API key.
- Foundation: Pi, used as a framework. OpenCode is rejected.
- The TUI has its own custom look, named "Broth". "The TUI" below describes it.
- The harness runs on the developer's computer by default. The agent works in a container when the project has a recipe. The developer can choose another environment for a session.
- A session is durable: it continues after a crash, a restart or a closed laptop.
- The developer sees the agents' changes live in their own editor, and can edit at the same time.
- The file layer must carry multiplayer later without a rewrite.
- Delta is only a reference for file sync. We look at it when we are not sure how to do something. A faster way of our own is welcome.
- Udon is built with Udon as soon as it can do a small job.
- Each model level has a fallback model for when a limit is reached or a provider is down.
- Udon does not own project secrets. The project and its sandbox own them. A sandbox also holds the commands of the agents. Without one, the developer chooses a mode. The user asked for this on 2026-12-26. "What agents may do" describes it.
- Udon notifies the developer when it waits for an approval or finishes.
- **One live fleet.** The developer, the agents that develop and the agents that check are in one project at the same moment, as people are in one Figma file. Nobody hands work over, and there is no step that merges. The user decided this on 2026-12-25. See "The fleet".
- Several jobs can run at the same time.
- Quick mode: a small question or fix does not enter a workflow.
- Udon reads the `AGENTS.md` and the skills that a project already has.
- Work runs in an ephemeral sandbox. Udon prepares it while the developer writes the first message (the user chose this on 2026-12-23). The end of the session deletes it.
- Every external connection is provider independent, not only the models: sandbox, search, code host, security audit, memory storage, company tools.
  Sail, Exa and GitHub are providers, not parts of the core.
- No `core` package. Each part of the engine is its own package.
- Bun does everything: runtime, packages, workspaces, type check, lint, format, tests and the executable.
- `bun compile` makes the native executable. The user chose it on 2026-12-22, although Bun marks it experimental.
  Who installs Udon needs no Bun and no Node. The user decided this on 2026-12-27. The build uses `--no-aot --bytecode`, because the build ahead of time leaves out the command line of Bun, and Udon needs it to install tools. The start screen comes about 0.1 s later.
- Claude subscription support stays. We read the terms again on 2026-12-27: Anthropic does not let other products offer a Claude login or its plan limits without approval. The user knows this and decided on that day that it stays anyway.
- Use what exists, every time: first a Bun built-in, then a package. Write our own code only when neither fits.
- Tests check behaviour, only where a test is needed. A refactoring must never break a test. Spies, stubs and mocks are forbidden. The fake model is the one exception.
- A test lives next to the thing that it tests.
- A setup wizard runs on the first use in a project and creates the config file there.
- The main agent judges how hard a job is and gives simple jobs to cheaper models.
- Users define agent types. The main agent gives each job to the right type.
- Masters run fleets of subagents and report to the main agent.
- Advisors are many background subagents. The user gives each one a mandate. They watch continuously.
- The advisors stay: they watch during the whole job. The check happens while the code grows, not at the end. Only `/flow` has a review as a step of its own, and a fleet reads the whole work once at its end.
- Each person cares about other things, so no fixed list of mandates fits. The user decided this on 2026-12-24:
  - The developer writes in their own words what they care about, for example "very good code quality". Udon reads the project and splits it into narrow parts. The developer deletes, changes and adds parts.
  - What a command can measure goes to a command, for example a lint rule. An advisor only watches what needs judgement.
  - A part is not an agent. The developer says what to watch, and Udon decides how many advisors that needs.
  - When the developer keeps rejecting the findings of a part, Udon proposes to change or delete it. It never does that by itself.
  - The parts of the team are in the project config. The parts of one person stay on their computer.
  - The main agent cannot change this list, because the advisors watch it.
- All review results go to the main agent. It applies the ones that it is sure about.
- Udon audits the security of the system that it builds, as a part of the code review. The audit is an abstract layer: the tool behind it can change. IronBee is one example, not a requirement.
- Computer use, browser use and similar abilities are abstract layers too: the tool behind each one can change, and the engine never names it.
  The user decided the first ones on 2026-12-27: Exa for search, agent-browser and Ardia for the browser, and Cua Driver for the computer. No computer use is the usual answer. "What the agent can reach" says how.
- Udon supports three kinds of model provider: every subscription that we can support, each OpenAI-compatible API, and each Anthropic-compatible API. The user gives an address and a key for the last two.
  Pi has both API kinds and most subscriptions already, so Udon exposes them and writes no client of its own.
- Claude subscription support stays, through `pi-claude-bridge`, as a separate plugin.
  Read on 2026-12-22: Anthropic does not allow a third-party product to offer Claude subscription login without its approval.
  A user may sign in to the unmodified Claude Code. The terms do not say if that covers a product that runs Claude Code. Check this again before the public release.
- LSP support is required.
- Company tools (MCP) connect on demand and do not fill the context.
- Exa is the first search provider.
- A narrator tells the developer, at a high level and without code, what happens now.
  It lists what the agents decided on their own. Example: "Added Temporal for background jobs", "Added these sub-features".
  Deviations from the approved scope are in the same list.
- A check that already passed in the sandbox does not run again on the pull request.
- In a project that uses Udon, a check runs only for what the change affects.
- When the base branch moves after a check passed, Udon updates the branch and runs the affected checks again in the sandbox.
  This is the default. The config can accept the old proof instead.
- All of this is configurable from one config file.
- This TUI is the first step of the larger Udon in `~/Projects/udon-old`. It does not replace that plan.
  Web and multiplayer come later, on top of the same engine.
- A mobile app comes later. The developer continues the same session from the phone, in sync with the computer.
- The engine is separate from the screen, so those surfaces can come later.
- An agent from outside can read the screen of a running Udon and press its keys. The user decided this on 2026-12-26. "An agent that uses the screen" says how.

### The TUI

The user chose this on 2026-12-22, from drafts that ran in the terminal.

- There is one screen: the session. It works like the chat of Claude Code. `udon` starts a new session.
- `udon --continue` (`-c`) opens the last session of the folder, and `udon --resume` (`-r`) shows the list of its sessions. `udon --resume <id>` opens one of them, from any folder, and it works in its own folder. The user asked for this on 2026-12-24, as in Claude Code.
  - Each session has an id that never changes. Udon prints the command with it when the developer leaves.
  - The session keeps its model, unless `--model` names another one. It also stays where it was, so `--sandbox` does not go with these options. `/sandbox` moves it.
  - With a message, for example `udon -c "now the tests"`, the answer comes without the screen. `udon resume` is for scripts: without a message, the agent just goes on.
- The list of the sessions covers the chat, because it needs the space. On the left, the sessions stand under Today, Yesterday, This week and Before.
  On the right stands the end of the chosen conversation, as it looks in the chat, with the place, the model and the id. A narrow terminal shows only the list.
  - `/rename <name>` gives the session a name, and the lists show it in the place of the first message. The user asked for this on 2026-12-26.
    The status line shows it too. `/rename` alone puts the name into the message box, to change it there. An empty name brings the first message back.
    The name stands in the record of Udon. Pi can keep one in the conversation file, but then each look at the list of the agents reads that whole file.
  - The search looks at the name and at all messages and answers, not only at the first message. It does not look at what commands printed. The title gives the number of all sessions, and none is left out.
  - A session that is open on another screen says so. Udon opens it there too, and both screens show the same work. "A session on a server" has the rules.
- `!` in front of a line runs it as a command, without a model, for example `!git status`. The user asked for this on 2026-12-27.
  - It runs where the agent works: in the sandbox, or in the folder of the developer. It has no time limit and no terminal, so `vim` does not work there. Esc stops it.
  - While it runs, the chat shows its last 10 lines, at most 10 times in a second. After that the output stands there open, with its last 40 lines, and the agent sees it with the next message. A message that comes while the command runs waits for it.
  - While the agent works, the command runs next to it. When the agent is done first, the command goes on, and esc still stops it. This is also so when its turn fails. No mode asks about it, because the developer wrote it. So Udon never suggests a message that starts with `!`. An agent at a shared screen cannot run one.
  - `executeBash` of Pi does this: it stops the command, cuts the output and keeps it in the conversation. Udon only gives it its own runner. The `!` of Pi itself is a part of its screen, which Udon does not use.
  - Known limit: Pi writes the whole output into a temporary file without a limit. `!yes` wrote more than 1 GB in a few seconds, and esc needed 2 seconds there.
- A new session shows the logo at the top, next to the version, the model and the folder. It does not list work that waits.
- A slash command controls everything, for example `/theme`, `/model`, `/changes` or `/sessions`. Its panel opens on the right, and Esc closes it. There are no other shortcuts to learn.
- The chat shows the messages, and one line for each thing that Udon did, with the names of the files. A failure opens its details by itself.
- A command with several lines, or a long one, stands as a block of code with its lines and its colours. The user asked for this on 2026-12-26.
  It shows 3 lines, and a click shows all, also while it runs. The time and "esc stops" stand above a command that runs. The code in an answer has the same ground and the same colours.
  The colours of a shell come from `tree-sitter-bash` (MIT), because OpenTUI brings only those of TypeScript, JavaScript, Markdown and Zig.
- `/changes` shows each file that is different since the session started, no matter how it changed: a tool, a command, another way for a decision, or the developer. The record of the files gives this. Without a sandbox there is no record, so it shows only what the tools of the agent wrote.
- A session that goes on opens the servers of its recipe on the computer at once, before the agent works.
- When the chosen model still needs something, such as its plugin, the chat says so before the first message. A message that no agent got goes with the next one.
- The developer can write while Udon works. Udon reads the message after the step that runs now.
  Esc stops the running step. When a message waits, Udon reads it at once and goes on with it. When none waits, all work stops. So a second Esc always stops everything.
  Ctrl+C stops all work and puts a waiting message back into the box. When nothing runs, it leaves.
- Udon also answers such a message at once, and the work does not stop. The answer is one to three sentences under the message.
  The message and the answer stand in one card with a bar and a colour of its own. The card waits below the running step and never cuts a text in two. When the agent reads the message, the card takes its place in the chat.
  The card says if Udon has read the message or if it still waits, and that the quick answer comes from a small model. The user could not see this before 2026-12-27.
  A small model writes it from the task, the last steps and the step that runs now. It has no tools.
  It knows for how long the step runs, and never says that a step does not hang, because it cannot see that.
  The working agent still gets the message, with a note that holds the answer, so it does not say the same again. When the agent reads the message first, it answers itself and the small model stops.
  The Claude Code desktop app has the same behaviour since December 2026. We watched it from outside and wrote our own code.
- A small agent, the next-prompt agent, reads the last message of each turn and writes the most logical next message of the developer.
  The empty message box shows it in a faint colour. Tab or the right arrow puts it into the box, so the developer can change it or send it. Any other key ignores it. It never sends anything by itself.
  It uses the cheapest small model of the same provider and the same maker, for example Haiku for a Claude session. Without one, it uses the model of the session.
- Under the message box: the model, the branch, the context, and the limits of the subscription. Each limit fills its own label.
  With a sandbox, the right side of the same line shows the provider, the CPU, the memory and the open ports.
  The model, the branch, the sandbox and the ports have an icon of a Nerd Font in front, as in NERDTree. The user asked for this on 2026-12-24.
  They show only when the terminal can draw them, else there is no icon. No terminal says which font it has. So Udon looks for an installed Nerd Font, and it knows the terminals that bring the symbols with them: Ghostty, Kitty and WezTerm. Over SSH, only those count.
  An empty line keeps these labels apart from the message box.

The look:

- What Udon itself says has a bar on the left and the name `system` over it, so nobody takes it for an answer of the model. The user asked for the bar and a name on 2026-12-24. The name was `udon` until 2026-12-27, when the answers got that one.
  Messages that follow each other share one bar. Each step of the recipe is one line, and the line changes when the step ends: `✓ bun install  3 s`. After a failure, the bar is red and the end of the output stands under the step.
- The background is one soft light. Its colour shows the state: amber while Udon works, red when it waits for an answer, green when nothing waits.
- The edge of the message box is a light too. It runs around the box while Udon works.
- The logo is a bowl of noodles with a face. Its eyes follow the mouse, and the cursor while the developer types. It chews while it works, cries after a failure, laughs after a success and sleeps when nobody is there.
  When the chat scrolls the bowl away, a small face stays above the message box.
- Three effects: grain, vignette and bloom. Each one has a switch and an amount in `/theme`, and starts at 70%.
  The grain is a picture under the text and needs the Kitty graphics protocol. The other two need 24-bit colour.
  Udon asks the terminal what it supports. An effect that is not supported does not appear, and a coloured bar on the left shows the state.
- Two themes of our own: `Udon`, and since 2026-12-27 `Udon Night Shop`, with the colours of the shop in the launch film. The user asked for it.
- Well-known themes, such as Kanagawa and Rosé Pine, in a list with search. The screen shows each one at once.
  The themes come from `tinted-theming/schemes` (MIT). Text that is hard to read gets more contrast.
  The light is never so bright that white text on it has less contrast than 6.5. Some terminals, such as Rex, paint text black where the contrast is low, and then words turned black while the light moved.
- A new panel follows the same look.
- A terminal can change the colour of text, as Rex does with "Force theme colors". So a colour with a meaning is a background, or a word says the same.

### The setup wizard

Built on 2026-12-27. The user asked for a show in the look of the bowl, and for a start into the first message.

- `udon` opens it when the project has no `.udon/config.yaml`, or when the developer has no model yet. `udon init` opens it again, and `udon init --yes` writes the defaults without a question.
  `udon run`, an earlier session, the list of the agents and the screen of an agent never open it. `UDON_SETUP=off` turns it off.
- Each step puts something into the big bowl: the project is the broth, the theme is the bowl itself, the models are the noodles, the choice of who starts a fleet is the fish cake, the sandbox is the egg, the small questions are the onions, what matters to the developer is the spice, and the preview lights the fire. Then the screen goes over into the chat. Any key ends this show.
- Enter alone gives a working setup. Esc on the first step opens the chat, writes nothing, and the next start asks again.
- The model for hard work is also the model of new sessions.
- The theme has a step of its own. The user asked for it on 2026-12-27. The whole screen puts each theme on while the developer moves through the list or searches. Enter keeps it, and Esc brings the old one back. The effects stay in `/theme`.
- The project file gets only comments with the next steps, because rules that nobody asked for would run on each request. In a file that exists, only the checks that the developer chooses are new.
- One page has all the small questions, the toppings. The user chose them on 2026-12-27. Each one has a usual answer, so enter alone goes on:

  | Question                            | Usual answer                       | Where it goes   |
  | ----------------------------------- | ---------------------------------- | --------------- |
  | Web search: Exa                     | Exa when Udon has a key, else none | personal file   |
  | Browser: agent-browser or Ardia     | agent-browser when it is there     | personal file   |
  | Computer: Cua Driver                | none                               | personal file   |
  | Mode, only when there is no sandbox | the mode of now                    | with the screen |
  | A check of our own after each turn  | on                                 | personal file   |
  | Memory: auto, asks first or off     | auto                               | personal file   |
  | Notifications                       | on                                 | personal file   |
  | Ask at: a limit for what it uses    | none                               | personal file   |
  | Side notes                          | on                                 | personal file   |
  | Code review and security audit      | off. A yes adds them to the file   | the team's file |

- When the program of an answer is missing, the wizard shows the exact command that installs it, and runs it only after a yes. When a key is missing, it asks for the key.
- When a project has a config, a teammate chooses only the models, the sandbox and their own toppings.
- A row "Services" opens the list of "Services over MCP". It connects at once, as the models do.
- The spice asks what matters to the developer, in one text that can stay empty. Udon sends it as the first message, `/care <text>`, so the wizard does not wait for a model. "What the developer cares about" says what comes next.
- It has no template for a workflow: `/fleet setup` and `udon setup` do that work, and the file names them.

### The spending limit

Built on 2026-12-27. The user chose the two limits, and that it is off until the developer wants it.

- `spending: { dollars: 5, week: 80 }` in `~/.config/udon/config.yaml`. One of the two is enough, and `none` is the usual value. A project cannot set it.
- `dollars` is for one session, and counts only what an API key pays. The price that Pi names for a subscription does not count, because nobody pays it.
- `week` is how much of the week of a subscription is used, in percent, as the provider says it. All sessions and other programs share that week.
- All agents of the session count together: the chat, its readers, the writers of a fleet, and the small questions beside the conversation.
- At the limit, each agent waits before its next step, and Udon asks the developer. The question also leads to a notification.
  - After a yes, a session can use the same number of dollars again before the next question. For the week, Udon does not ask again in this session.
  - After a no, all the work stops, and the turn says why. The next message asks again.
  - `udon run` cannot ask, so the work stops there with the reason. A session without a screen waits, and the list of the agents shows the question.
- An answer that the model has started comes to its end, so a session can go a little over the limit.

### Notifications

Built on 2026-12-27. Udon calls the developer back who looks at another window or another tab.

- It does so when the work is done, when it stopped with a problem, and when it waits: for an answer, a permission, or the yes that a flow needs.
- It is quiet while the developer looks at the screen. The terminal says when they go away and come back. A state counts after one second, so the change from one message to the next in the row is no news.
- OpenTUI sends the notification in the way that the terminal knows. A terminal that knows none gets the bell, which most of them show at the tab.
- The text is one of three sentences and the name of the session. Nothing from an answer is in it, because a notification can stand on a locked screen.
- `notifications: false` in the personal file turns them off, and the wizard asks for it. The Udon of an agent never sends one.
- The status for Rex says now that a flow waits, and not that it is done.
- A session without a screen has no terminal, so Udon starts the program of the system: `osascript` on macOS and `notify-send` on Linux. The text and the setting are the same.
  It calls when the work is done, when it failed, when it waits for an answer, and at the time limit, but not when the developer stopped it. Windows has none yet.
  This is our own code, because the packages for it need files next to their code, which the executable does not have.

### What the developer cares about

Built on 2026-12-27, from the decision of 2026-12-24 above. `/care` and the words of the developer start it, in the first chat after the wizard or at any time later.

- The agent of the chat reads the project and proposes 2 to 8 narrow points. For each one it says what goes wrong without it, and who has it: the team or only this developer. What a command can measure is no point: it names the lint rule or the test for it. Its instructions come with this message.
- Udon shows the whole list, and writes it only after a yes. So the agent can propose a change, but it cannot make one. `save_cares` always takes the whole list.
- Both files have the key `cares`, a name and a sentence for each point: `.udon/config.yaml` for the team, and the personal file for the developer, in all of their projects. Only this key changes.

  ```yaml
  cares:
    own-data: Each query in src/db.ts filters by the user.
    money: { look-for: Prices are whole cents, model: careful }
  ```

- A point is not an agent. One agent looks for up to 4 points of the same model, so 8 points are 2 agents and not 8. They are `team-cares` and `you-care`.
- The same list works in three places: these agents watch the chat, each job of a flow, and in a fleet they are checks like the others.
- They start in the same session, right after the yes. The points of the team need a yes in each computer, like all jobs of the file. The personal ones need none, because it is the developer's own file.
- After a yes for a file that had no agents before, Udon does not ask a second time. When the file has jobs that nobody allowed, or when agents that were allowed went out of it, it does.
- The question shows each point with its model, and what goes away. A model that nobody named is refused before the question.
- Not built yet: Udon proposes to change or delete a point when the developer keeps rejecting its findings.

### Files dropped on the message box

Built on 2026-12-27. The user asked for a label with a preview in the place of the whole path.

- A terminal pastes the path of a file that somebody drops on it. When all of the pasted text is paths of files that exist, each one becomes a label with its name. One key deletes a label. Other text stays as it is.
- An image also shows as a small picture, in the box and in the chat. OpenTUI draws it, with real pixels where the terminal can do that and with blocks elsewhere.
- In the message, a file is a link of Markdown: `[name](</path>)`. So the queue, the record and the list of the sessions need nothing new.
- The model gets an image itself, made smaller by Pi. It gets only the path of any other file.
- The path of a file in the project starts with `./`, so it is right in a sandbox too. A file from outside the project is not in the sandbox: the model sees such an image, but the agent cannot copy or change it there.
- Udon copies a file from the temporary folder to `dropped/` in its home, because macOS deletes a new screenshot soon after the drop. Nothing deletes these copies yet.
- The writers of a fleet get only the link, not the image.

### Also in the first version

These come from the old plan. The user approved them on 2026-12-22.

- Memory: Udon remembers across sessions. Built on 2026-12-27, see "Memory".
- Rules: each rule informs, warns or blocks. The developer can waive a rule once, with a reason. Udon records the waiver.
- Budget: a session has a limit for all its agents together, see "The spending limit", and Udon tracks the tokens.
- Evidence: QA shows a test and a screenshot, log or recording for each requirement.
- Outputs: Udon copies reports, screenshots and other outputs out of the sandbox before it deletes the sandbox.
- Watchdog: an advisor that catches agents in a loop and agents that edit the same file.
- Token saving: a long tool output stays whole in a file. The model gets a summary and the path.

## Proposed, not confirmed by the user

- Use the Pi SDK as the engine. Do not use Pi's ready-made screen. OpenTUI draws our own (the user approved it on 2026-12-22).
  Cost: we also build login, model selection, session resume and diff screens.
- Use a small monorepo with Bun workspaces. "Folder structure" below shows it.
- Start agents directly through the Pi SDK. Do not use ready-made subagent or advisor packages: they bring their own delegation logic.
- We write the workflow engine, the state on disk, the decision list, the setup wizard and the sandbox providers.
- The workflow engine owns the stage order and the approvals, not an agent. State on disk lets a run resume.
- Roles point to model levels (`simple`, `normal`, `hard`). Each user maps the levels to their own accounts.
- Sandbox contract in `provider-api`: create, reopen by id, run a command with streamed output, stop it, read and write a file, suspend, destroy.
  A command never gets the variables of the developer. Whoever starts it gives each one by name.
  Each provider lists its extra capabilities, such as a port URL or a snapshot. The engine never names a provider.
  The first version ships two providers: Sail and the local machine. The second one proves that the contract is not shaped around Sail.
  The local machine gives no isolation. The wizard says so.
- Setup wizard: built on 2026-12-27, see "The setup wizard".
- The project config goes to git: agents, workflow, rules, advisors. A small personal file on the computer holds the model map and the sandbox choice.
  The personal file overrides the project config. Keys stay in the system keychain or environment variables, never in either file.
  When a teammate opens a project that has a config, the wizard asks only for the personal part.
- A config from an unknown repository needs approval on first use, because a config can run commands.
- Decision list: the agents must record decisions. The narrator also compares the real changes with the approved scope.
- Ask first: new service, database, paid tool, out-of-scope work. Do and list: sub-feature, behaviour, small package.
- An out-of-scope part stops and asks. The other parts continue.
- Memory, first version:
  - Two scopes: project memory and personal memory. A company is the third since 2026-12-27. The first two stay on the developer's computer, and go to the cloud later.
  - Plain Markdown files. No database and no vector search.
  - It holds decisions with their reasons, answers to the decision list ("keep", "undo"), corrections and project facts. It does not hold the chat history.
  - Subagents propose a memory. Only the main agent writes it. The decision list shows each new memory, and the developer can undo it.
  - An agent gets a short index and reads a full memory only when it needs it.
  - A secret never goes into memory. Text from the web or a tool never becomes a memory without the developer's approval.
  - A rule is an order and a memory is knowledge. When they conflict, the rule wins.
- npm name: `udon` is taken. `udon-cli` was free on 2026-12-22. The command stays `udon`.

## Folder structure

Proposed, not confirmed by the user.

```text
udon/
  apps/
    cli/                      the `udon` command
      src/
        commands/             run, init, resume, doctor
        wizard/               the setup screens
  packages/
    tui/                      the session screen, panels, themes. It reads events and knows no engine
    session/                  opens a session and connects the parts
    session-host/             runs a session in its own process, and connects the screens to it, also over SSH
    workflow/                 stages, approvals, resume
    advisors/                 standing watchers, with the watchdog
    narrator/                 current work and the decision list
    agents/                   main agent, masters, fleets, agent types, budget
    workspace/                the job record, folder sync, branches, merge, undo
    checks/                   picks the checks to run. Until then, `session` runs them and records the proof
    memory/                   project and personal memory, and the search in that of a company
    rules/                    inform, warn, block, waivers
    environment/              the recipe of a sandbox and its steps
    config/                   schema, project and personal files, project detection
    events/                   the event stream that every screen reads
    provider-api/             one contract per provider kind
    command-runner/           runs and stops commands in a Linux machine, for each sandbox provider
    cloud-sandbox/            what the companies that rent machines share: key, commands, ports and sleep
    local-programs/           runs and installs programs on this computer, for the providers that need them
    search-service/           asks a web search with the key of the developer, for each search provider
    provider-tests/           what each provider of a kind must do, as tests that the provider runs
  providers/
    sandbox/
      local/
      sail/
      e2b/
      daytona/
      modal/
      vercel/
    session-host/
      local/
    search/
      exa/
      tavily/
      brave/
      firecrawl/
      parallel/
      perplexity/
      serper/
    browser/
      local/                  agent-browser, Playwright, Ardia, and the hosted browsers that agent-browser drives
    computer/
      cua-driver/
      agent-desktop/
    memory/
      git/                    the memory that a company shares, in a repository of its own
    code-host/
      github/                 tells GitHub which checks passed
    security/
      local-scanners/
    model/
      claude-subscription/
  templates/                  small fix, feature, full product flow
  docs/
  bunfig.toml                 lint, format and test settings
  package.json                workspaces and scripts
  tsconfig.json
```

- Dependencies point down only. A package never imports one from its own layer or a layer above:
  1. `apps/cli`
  2. `session-host`, then `session`
  3. `workflow`, `advisors`, `narrator`
  4. `agents`
  5. `memory`, `rules`, `checks`, `workspace`, `environment`
  6. `config`, `events`, `provider-api`
- `tui` imports only `events`. `apps/cli` connects it to `session`.
- `providers/<kind>/<name>` is one package. The kind folder holds no code and no `package.json`.
  The workspace pattern is `providers/*/*`. The package name is `@udon/<kind>-<name>`, for example `@udon/sandbox-sail`.
  `provider-api` has one contract file per kind, with the same name as the kind folder.
- Providers import only `provider-api`, `command-runner`, `cloud-sandbox`, `local-programs` and `search-service`, and `provider-tests` in their tests. No engine package imports a provider or a screen.
- Each package has one public entry file. Other packages never import its inner files.
- Packages export TypeScript source, so no package needs its own build step.
- Do not add a `core`, `shared`, `common` or `utils` package. Put a helper in the package that owns its topic.
- Only `apps/cli` knows which providers exist. It loads the ones that the config names.
- Pi already covers model providers. A model package exists only for what Pi does not have, such as the Claude subscription.
- MCP covers company tools, and the config lists language servers. Neither needs a package per tool.
- Memory starts with Markdown files inside `packages/memory`, behind the contract `MemoryStore` of `provider-api`. The second storage came on 2026-12-27, for the memory of a company, and it is `providers/memory/git`. The folder stays in the package: each Udon has it, and nobody chooses it.

A project that uses Udon gets:

```text
.udon/
  config.yaml                 agents, workflow, rules, advisors (git)
  runs/                       state and outputs of each run (git ignores it)
~/.config/udon/
  config.yaml                 personal model map, and what the agent can reach
  tools/                      programs that Udon installed after a yes
  memory/                     personal memory, the memory of each project, and a copy of that of the company
```

Commands, all present in Bun 1.5.0:

| Job        | Command       |
| ---------- | ------------- |
| Type check | `bun check`   |
| Lint       | `bun lint`    |
| Format     | `bun fmt`     |
| Test       | `bun test`    |
| Executable | `bun compile` |

The executable works as Bun when `BUN_BE_BUN=1` is set, and so it installs tools and providers without another Bun.
`--no-compile-autoload-bunfig` and `--no-compile-autoload-dotenv` must stay. Without them, a file in the folder of a project could run code inside Udon.
The release builds each program on its own system.

### A release

- The version stands only in `apps/cli/package.json`. A tag `v<version>` runs the checks, builds for macOS and Linux, on ARM and Intel, and tries each program. Then `scripts/release.sh v<version>` on a Mac makes a draft. A person publishes it.
- A release signs the macOS programs with the Developer ID of Reyz Inc. and lets Apple check them. The user decided this on 2026-12-27.
  The Mac of a maintainer signs, with the certificate and the notary login in its keychain. So the keys never leave it, and GitHub has no secret of a release.
- `scripts/tap.sh v<version>` brings a published release to Homebrew, in `reyzai/homebrew-udon`. The user asked for Homebrew on 2026-12-28.
- `bun run release:try` tries a program, and `bun run release:licenses` collects the licenses. The address of the repository stands in no file.
- Linux needs glibc. There is no program for Windows; Udon runs there in WSL.
- Not tried yet: a real Intel Mac. The program for it runs in the check of GitHub and through Rosetta.

## Where a session runs

The user approved this section on 2026-12-22.

Two separate things:

- Durable: Udon saves each finished step, so a stopped session continues from the last one.
- Session environment: the machine where the engine runs. It decides if work goes on while the laptop is closed.

| Environment               | Laptop closed                       | When  |
| ------------------------- | ----------------------------------- | ----- |
| This computer             | Stops, then continues when it wakes | First |
| A server of the developer | Work goes on                        | Built |

- The engine is a background process, one for each session. The TUI connects to it through the event stream. A closed terminal stops nothing.
- A session can be streamed anywhere. The user decided this on 2026-12-24. The screen is only one of its viewers, and it holds nothing that the session needs.
  So the same connection can later serve a phone, a web page, another computer or a teammate. "Stream a session" below has the steps.
- The first plan was a provider kind `session-host`, with a default in the wizard. It is not built. The developer names the server when they start Udon: `udon join me@server:shop`. Chosen by the agent on 2026-12-27, because a server needs Udon and its logins before a session can start there.
- The session environment is not the sandbox. It holds the logins and lives as long as the session. Agent commands never run in it when a remote sandbox is set.
- A server needs its own model logins. Read each provider's subscription terms before we support a subscription there.
- An interrupted model call runs again. An interrupted command may have changed something, so Udon records start and end.
  When the end is missing, the agent checks the real state first. It does not repeat the command blindly.
- Look at a ready library before we write the step storage. Candidates with SQLite and Bun: Reflow (MIT), Aiki (Apache-2.0, beta).
  DBOS is more mature, but its TypeScript version needs Postgres. That is too heavy for a local tool.

## Where the files live

The user rejected "files only in the sandbox with git checkpoints": it blocks live editing and would not survive multiplayer.
The user approved the five safety rules on 2026-12-22. The rest of the design is proposed, not confirmed by the user.

The truth is a live record of the job, not a folder. Folders are copies of it.

```text
          job record (ordered log, on the session host)
            /              |                  \
   your folder      sandbox checkout     later: a teammate
   your editor      commands, tests      or the web app
```

1. The session host puts all changes in one order and gives each one a number. There is no CRDT.
2. A change names the file, the content that it started from and the new content. Content has the same id that git gives it.
   A file that nobody changed stays a reference to its git blob and costs nothing.
3. If the file still has the content that the change started from, the host accepts the change. Else it merges the two by lines.
   When the same lines changed, it asks. A merge runs only when two sides touched the same file.
4. A session works with the project folder that the developer has open in the editor. A save there reaches the agent, and the work of the agent appears there.
   The user decided this on 2026-12-23. Before, each job had a copy, and a save in the normal folder did not reach the agent.
   Only a second session in the same folder gets a copy, so that two agents do not write to one folder.
5. A small sync process watches each folder. It reads only changed files, and scans file dates every 10 seconds as a backup.
6. Each change keeps its author, conversation step and decision. "Undo" on a decision uses this.
7. Each agent works on its own branch of the record and has its own checkout in the sandbox, so half-finished work of one agent does not break the tests of another.
   A finished step merges into the main line of the job. The developer's folder shows the main line, or follows one agent.
8. Git keeps the commits. Udon makes a commit from the main line at a clean point.

### Safety rules

The user approved these rules on 2026-12-22.

1. Same lines changed on both sides: do not write an automatic merge to disk. Ask the master or the developer.
2. A save that looks like it started from old text: ask, do not guess.
3. Two new files on the same path: keep both. A delete against an edit: ask.
4. Before a command runs, wait until the checkout has the expected change number.
5. On attach or reconnect, record the changes on disk first. Only then write to disk.

Also:

- While a question is open, each side keeps its own text.
- Udon saves the record before it writes any file. After a crash it recognizes its own writes, because the content id is the same.
- Files that git ignores do not sync. Each checkout installs its own dependencies.
- A file that is binary, over 1 MB or not valid UTF-8 syncs as a whole file. When both sides change it, Udon asks.
- Large changes travel in compressed chunks of 400 files, so the connection stays alive.
- A dead connection can look open. Both sides send a small message every 1.5 s and drop the connection after 5 s of silence.
- Live means "on save" with a normal editor.

### Measured

Measured on 2026-12-22 with a throwaway trial and a clone of `microsoft/vscode` (21,743 files, 374 of them binary).
One side ran on the Mac and one in a Linux container on the same Mac, with 25 ms of added delay each way.

| Case                                                                             | Result                                                    |
| -------------------------------------------------------------------------------- | --------------------------------------------------------- |
| Save to the other side, median                                                   | 47 ms to Linux, 37 ms to the Mac                          |
| A formatter over 1,000 files                                                     | 0.2 s                                                     |
| A formatter over 10,000 files                                                    | 2.3 s, 1.3 s of it the formatter's own writes. 41 MB sent |
| A single save after those 10,000 files                                           | As fast as before, 172 bytes                              |
| Rename a folder with 1,355 files while the other side edits one                  | 0.13 s, the edit survived                                 |
| Switch a git branch with 3,000 changed files                                     | 0.5 s after git finished                                  |
| A 9.7 MB binary file                                                             | 0.15 s                                                    |
| A command right after a remote edit, with the wait                               | 20 of 20 correct, 28 ms median                            |
| All five rules, and 40 saves at once in one file                                 | Nothing lost                                              |
| Connection dead for 12 s, 100 rounds of saves, a rename, a new file and a delete | Nothing lost, in sync 3.4 s after it returned             |
| A process killed during a 600-file write, 4 points on each side                  | 8 of 8 recovered, all files equal                         |
| Restart on the Mac after the 10,000 files                                        | Ready in 0.3 s                                            |
| Memory of the sync process                                                       | Up to 143 MB                                              |

### As built

Built on 2026-12-23 in `packages/workspace`, with git as the engine. A session uses it when it has a sandbox.

- The record is a private git repository in the state folder of Udon. It borrows the content that the developer's own `.git` has.
  The main line and each side have one row of commits. Open questions are in a JSON file next to it.
- Git does the hard parts: it finds the changes, packs them for the way, merges by lines and follows a file into a renamed folder. The host needs git 2.40 or newer.
- The small steps of a save run inside Udon with `es-git` (libgit2): it compares two trees, reads a file, and adds a commit to the record.
  Git itself does the rest: it looks at the folder, reads the ignore rules, merges, and changes the repository of the developer.
  Reasons: `es-git` read 112 of 12,096 ignore cases in another way than git, and 25 of them would show a private file. With 20,000 files it was also slower at finding changes, and it stops the screen while it works.
- The sandbox needs only git and a shell. The code uses only the sandbox contract, so it is the same for every provider.
- Before a write, Udon looks at each new place. Git replaces a file or a folder that it ignores without a word. Udon leaves it alone and asks, and its content does not go to the sandbox.
- Udon looks at the sandbox before and after a command and each second while one runs. It does not look at an idle sandbox, because that would keep it awake.
  So a process that stays in the background shows its changes with the next sync.

Measured on one Mac with the local provider and 4,000 files, while other programs used the computer:

| Case                                        | Result       |
| ------------------------------------------- | ------------ |
| First start, with all files to the sandbox  | 0.9 s        |
| Start again                                 | 0.24 s       |
| Save to the sandbox                         | 0.16–0.22 s  |
| Added to a command that changes nothing     | about 0.1 s  |
| Added to a command that changes one file    | about 0.18 s |
| A command that changes 300 files, with sync | 0.36 s       |

With the VS Code repository (21,754 files) and commits, also on one Mac: first start 8.9 s, start again 0.85 s,
0.5–0.6 s added to a command that changes nothing, about 0.7 s to one that changes a file, and 1.3 s for a commit.
Most of that is git looking at each file on both sides. Make it faster before Udon works on a repository of this size.

With `es-git`, a save in a project of 200 files took about 125 ms and not 163 ms (the middle of 6 saves each, on a busy Mac). The rest is mostly the git processes that stay. A real provider adds its network delay.

**Private files.** The user approved this on 2026-12-23: what the developer keeps out of git stays private until they share it.

- The agent can change `.gitignore` too. So Udon keeps each set of ignore rules that the developer wrote. A new file must pass all of them before it goes to the sandbox, also when it comes later.
- Rules that are only on the computer count too: `.git/info/exclude` and the global ignore file.
- When the developer takes a rule out, the file still stays private. `share` sends it. The TUI needs a place for this.
- The agent cannot put a file in a private place, and a link that leads out of the project does not reach the developer's folder. Udon asks in both cases.
- A file that git already tracks is not private, also when a rule names it.
- A "but not this" rule (`!name`) of the agent never opens what a rule of the developer closes, whoever wrote first.
- A commit of the agent goes through the same checks as a file. When it holds a private file or a link out of the project, no branch moves, and the chat says so.
  Udon looks at each commit, because a file that a later commit deletes is still in the history.
- A link into `.git` counts as a link out of the project.
- When the developer accepts a file of the agent at a private place, Udon shares that file from then on. The list says this before the choice.

**Commits.** Both folders have the same branch and the same commits.

- A commit of the agent arrives in the developer's repository, and the branch goes forward. What the developer staged stays staged.
- The user decided on 2026-12-23: the branch goes forward by itself, and the agent's commits carry the name "Name (Udon)" with the developer's email.
  The name is a label and no proof, because the agent can change it in the sandbox.
- This writes to the `.git` of the project. The branch of the developer goes forward with each commit of the agent, and changes when the agent changes it, as without a sandbox.
- The agent may add commits and rewrite its own. It cannot rewrite a commit of the developer.
- When both sides made a commit, or the developer staged another version of a file in the agent's commit, no branch moves.
  The agent's commits wait at `refs/udon/agent`. The developer merges them, and the sync goes on. The chat says so.
- Git checks each object that comes from the sandbox.
- Udon runs no git hook in the developer's repository. Tools such as Husky keep hooks in the project, where the agent can write.

**The job folder and the session.** Built on 2026-12-23.

- `udon --sandbox <where>`, or `UDON_SANDBOX=<where>`, gives a new session a sandbox. See "Where the sandbox runs". Without it, the recipe of the project decides. The user approved this on 2026-12-24:
  - With `.udon/environment.yaml`, a new session opens in a container (`local`).
  - Without it, the session works in the folder of the developer. A container would have no tools and packages, so the tests would not run there. The status line says that there is no sandbox, and `/sandbox` names `/setup`.
  - When no engine runs, Udon stops and says so. It never goes to the folder in silence.
  - `none` means the folder of the developer, also with a recipe. Some projects need it: an app for macOS does not build in Linux, and tests that need Docker do not run in a container.
- The session keeps the project folder and the sandbox equal, in both directions. A running command sees a save too.
- A second session that starts in the same folder works in a copy: `jobs/<session>/<name of the repository>` in the home of Udon, with changes without a commit, private files and installed packages.
  The disk shares the content of both where it can. A copy of 23,000 files (722 MB) took 2 to 5 seconds and 168 MB on one Mac.
  A work folder of git (`git worktree`) gets a clone of its own, so that the two do not share a branch.
- An earlier session does not open while another one works in its folder.
- Udon cleans up in the background when the screen opens. The user decided on 2026-12-23:
  - A sandbox goes 7 days after the last message of its session. The session still opens, and gets a new sandbox with its files. Installed packages and other files that git ignores are gone.
  - A copy goes after 30 days. The session then works in the project, or in a new copy.
  - Work that is nowhere else never goes by itself: files, commits, branches and stashes, a file that waits for an answer, or a repository inside the project. When Udon is not sure, it keeps the place.
    `/clean` lists these sessions of the project. The developer goes on with one, or deletes its work after a second question.
  - In a copy, files that git ignores do not count as work, for example `.env`.
- Udon does not send a folder to a sandbox when it holds the home folder or the files of Udon, also through a link.
- The agent gets no variable of the developer. Its file tools read and write in the sandbox. A long output lies in the sandbox too, where git does not see it.
- An earlier session stays where it was. When its sandbox is gone, it gets a new one with the files of its folder.
- A session in which nobody wrote a message leaves no copy and no sandbox.
- The user decided on 2026-12-23: at the end of a session, Udon stops the running command and everything that the agent left in the background, for example a server.
  The files and the sandbox stay. With the next message, the agent learns what no longer runs. This is the same without a sandbox. Another model does not stop anything. The process of the session opens it again itself, so the servers stop also when the developer leaves in that moment.
  After a crash, the servers go on until the session is opened and closed again. A program that starts a process group of its own (`setsid`) is not found.
- `/questions` lists the files that wait. The developer keeps their text or takes the text of the agent.
- The agent cannot empty the project from its sandbox. Built on 2026-12-28 on the wish of the user.
  When it deletes 20 files or more at once, or half of a small project, the developer still has them, and `/questions` asks once for all of them.
  Further files that it deletes wait too, until the answer. A file that moves is not deleted, and one that a tool writes again waits no longer.
  A person deletes in their own folder without a question.
- `/apply` brings the work of a copy to the project. Built on 2026-12-23. It shows the difference first, and enter brings all files.
  It merges with what the developer changed in the meantime. When both changed the same lines, the project keeps its text and Udon names the file. The next `/apply` shows it again.
  It brings files and no commits, so the developer sees the work as changes without a commit. When a private file is in the way, Udon leaves the file out and says so.
  When the project changes between the look and the enter, Udon writes nothing.

**Another place for a session.** The user asked for this on 2026-12-24, and it is built for all places.

- `/sandbox` lists the places like `/model` lists the models. The user asked for this on 2026-12-24. The places on this computer and the ones on another computer are apart. In each group, the place in use comes first, then what is ready, and then what needs something: a key, a start or an installation.
- `/model` shows the models under the name of their provider, and the provider in use comes first.
- The last row makes the place in use the one where new sessions of this project open. Without it, the recipe decides.
- Enter on the place in use opens its machine: CPU, memory, disk and servers. ctrl+g goes back to the list.
- A place that needs a key asks for it in the same panel. One that does not run says what to do, and the session stays.
- Esc in a question goes one step back, to the list, also after an error.
- Another place needs a yes, other than another model, because the old sandbox goes. The conversation stays.
- Each sandbox provider tells its name for people, if it is ready, and if it needs a key. So the list and `udon login` know a new provider at once.
- The move starts with the yes and does not wait for a message. The user missed a sign of this on 2026-12-24, so the screen shows it until the end.
  The status line names the new place at once. The last line of the chat says the step and its seconds: it looks for work in the old sandbox, starts the new one, copies the files. Then the chat says that the session works there.
  A session that opens with the first message shows the same steps. The steps of the recipe come after that, as in each new sandbox.
- A message during the move waits, and goes to the new place.
- The new place opens first, and then the old sandbox goes. When the new one does not open, the session stays where it was, and Udon says why.
- The recipe runs after the move, as in each new sandbox. When it fails, the session is in its new place already, and the agent can repair the recipe there.
- Only the files of the project move. The recipe prepares the rest again, so the data of a database, running programs, packages and files that git ignores do not come along. Udon says this before, and the agent learns its new place with the next message.
- When the old sandbox has work that is nowhere else, nothing moves. Udon names the files, and only ctrl+r deletes them. When a file waits for the developer, they settle it first.
- Each move needs a yes, and the way to the folder of the developer says that the wall goes. An agent can never move a session.
- A session that works does not move. The developer waits, or stops it.
- A session in a copy goes on in its copy, also without a sandbox. `/apply` brings its work.
- The record of Udon keeps the choice, not the project. `--sandbox` and `UDON_SANDBOX` come before it, and without it the recipe decides.
- Udon remembers each project where it saw a recipe. When the file is gone, new sessions still open in a container, and Udon says that it is gone. An agent in a sandbox can delete the file, and that must not take the wall away. Only the developer chooses the folder.
- Open: the news for the agent is lost when the developer leaves before the next message.

**A sandbox on another computer.** Built on 2026-12-24 with Sail. The user approved the rules on the same day.

- `udon login sail` saves the key in the home folder of Udon, where only the developer can read it. `udon logout sail` deletes it.
- Before the files of a project go to another computer for the first time, Udon says what goes there and asks for a yes. It asks once for each project and provider, also with `--sandbox sail`, and it remembers only a yes.
  Without a terminal nobody can answer, so nothing goes there.
- The files of the project and its last 100 commits go there, and the secrets of the recipe when the developer allows them. Files that git ignores stay here, and so does the login for the model.
- Each session has its own machine. It sleeps when the session closes, and the next command wakes it. Only Udon deletes it, because it can have work that is nowhere else.
  A machine that only tries or saves a recipe ends by itself: after 10 minutes without work, or after one hour.
- A saved state keeps the memory too, because that starts faster. It stays for 30 days, and a project has one.
  It has the files and the commits of the project, and it stays when the machine goes. So the question before the first file leaves the computer says this too.
- A server opens on `localhost` only. No port is open at Sail.
- The machines have names without a meaning, and they are private to the account of the developer.
- The tests of the adapter are only in `providers/sandbox/sail`. They start real machines, so they run only when `UDON_TEST_SAIL` names a folder with a key. The CLI does not test one provider.
- Udon does not turn off the automatic sleep of Sail, so a machine that Udon could not put to sleep does not stay awake. Tried on 2026-12-25: after Ctrl+C a machine slept in 4 seconds. When the process of the session died before that, Sail put the machine to sleep after 63 seconds. Work that still runs in the machine keeps it awake.
- Tried by hand on real machines: file sync, a session that sleeps and wakes, moves between Sail, the folder and Docker, and a recipe with a saved state. All of it cost less than one cent.
- Not tried: a large project, and a connection that breaks.

**More companies.** Built on 2026-12-27: E2B, Daytona, Modal and Vercel. The rules are those of Sail: `udon login <name>` saves the key, the files of a project leave only after a yes, and no port is public. None of them was tried with a real account yet.

- `packages/cloud-sandbox` has what they share. An adapter has only the account, the programs and the machine calls.
- Each connection of a forward is a Python program in the machine, so a database works too.
- Udon opens a machine again only when it has the mark `app: udon`.
- A name can lead to something of a stranger. When an account of E2B does not have a template, its name can find a public one. So Udon asks with `getInfo`, which knows only the templates of the account, and starts by id.
- A session machine sleeps after about 10 minutes without work and stays until it is deleted, so its storage can cost money. A temporary machine ends by itself.
- E2B and Daytona keep the memory when a machine sleeps. Modal and Vercel keep only the files, so programs end.
- Longest run: E2B 1 hour (Hobby) or 24 hours (Pro), Daytona 24 hours (Starter), Modal 24 hours, Vercel 45 minutes (Hobby) or 24 hours (Pro).
- E2B and Vercel make text of the output, so bytes that are no text change.
- The sleep of Modal uses a part of its API that Modal calls experimental.
- A token of Vercel uses the usual team of the developer, and this team pays. `<token> team_...` names another one.
- There is no saved state for a faster start. Copies at E2B and Daytona do not end by themselves, so they could cost money for ever.
- The tests run only when `UDON_TEST_E2B`, `UDON_TEST_DAYTONA`, `UDON_TEST_MODAL` or `UDON_TEST_VERCEL` names a folder with a key.
- Cloudflare is not built. Its package runs only inside a Worker, so Udon would have to put a Worker into the account of the developer, and keep it up to date.

**Where the sandbox runs.** The user approved this on 2026-12-23. One option says it all, and the part after `:` picks the kind:

| Value          | Where                                                        |
| -------------- | ------------------------------------------------------------ |
| `local`        | The first engine that runs on this computer                  |
| `local:docker` | A container of Docker, or of a program that acts like Docker |
| `local:podman` | A container of Podman                                        |
| `local:apple`  | A small virtual machine of Apple `container`                 |
| `local:folder` | A plain folder. It is no protection                          |
| `in-place`     | The folder of the developer itself, with a wall around it    |
| `none`         | The folder of the developer itself, without a sandbox        |
| `sail`         | A virtual machine of Sail, on another computer               |
| `e2b`          | A virtual machine of E2B, on another computer                |
| `daytona`      | A virtual machine of Daytona, on another computer            |
| `modal`        | A machine of Modal, on another computer                      |
| `vercel`       | A virtual machine of Vercel, on another computer             |

- `local` looks in this order. macOS: Docker, Podman, Apple. Linux: Podman, Docker. Other systems: Docker, Podman. An engine counts only when it runs.
  Apple has the strongest wall. It comes last until it finds names on the network, because without them no package can be installed. The user approved this on 2026-12-23.
- Udon never takes `local:folder` by itself. When no engine runs, it says what to start. When the developer names an engine, Udon takes no other one.
- The session keeps the engine that it got, and `udon resume` uses it again. A session from before this counts as `local:folder`.
- Memory, CPU and image will go to the config, never into this value.
- `in-place` is for programs that start `udon run` where nobody looks, for example Soba. Built on 2026-12-28. Every other sandbox works in a copy, so a program that shows the change of the folder would not see it.
  - `@anthropic-ai/sandbox-runtime` (Apache-2.0) builds the wall with Seatbelt of macOS. It is a research preview, so Udon pins one version.
  - It works only on macOS for now, and refuses elsewhere. The package knows bubblewrap for Linux too, but nobody could prove that wall yet. The compiled program also lacks the seccomp helper that Linux needs.
  - Commands write only in the project and in a temporary folder that belongs to this session. The wall gives it to them as `TMPDIR`, and it goes away with the session. The folder that all programs of the computer share is closed: Udon and other programs trust what they put there. A program that ignores `TMPDIR` fails, for example `mktemp` without a name.
  - The package opens `/tmp/claude`, `~/.npm/_logs` and `~/.claude/debug` by itself, and Udon closes them again.
  - The `.git` of the project is read-only, and also the folder that a work tree shares. The same holds for each repository inside of the project: a clone, a submodule with files or without, and a Git folder that a `.git` file names.
  - Udon looks into each folder of the project for them when a session starts. No folder is left out, also no package. 164,000 folders take 2 to 3 seconds. After 30 seconds, or with a folder that it cannot read, no agent starts.
  - No command can make a `.git`, not in the project and not in the temporary folder. The settings of a repository can name a program, and an editor opens each repository in a project by itself. So nobody has to run anything. From the temporary folder, a repository could move into the project under another name.
  - The price: `git init` and `git clone` fail everywhere, so a test that makes a repository of its own fails too.
  - A command can still copy a whole repository of this computer into the project with `clonefile` of macOS. It cannot change the settings of the copy. Git judges a command by its text only in other tools; here the system refuses the write, in each form of the command.
  - The network is closed, also to this computer. `allowed-hosts` in the personal file opens hosts. A project cannot open one, because it can come from anybody.
  - `--allow-internet` opens every public host for one run, but only by name. A bare address says nothing about the host behind it, so it stays closed, and so do this computer and all private networks. With this option, a name under `allowed-hosts` that leads to a private address stays closed too, unless the address is there as well.
  - `--deny-host` closes a host with its subdomains for one run, and wins over both. Udon does the same by itself for the hosts of all Git remotes in the project, because the wall promises that no push gets out. It asks git and ssh for the real host, so `insteadOf`, a separate address for a push and a short name in the settings of ssh count. The price: a download from the host of the remote fails too, for example a release on GitHub.
  - Without `--allow-internet`, the agent gets no web search, because one switch has to close the whole internet. This counts each time, also when the session goes on. With it, the search company reads the pages, and not this computer. So a denied host counts for no search.
  - The agent never has a browser here, also not with `--allow-internet`. A link, a redirect or a bare address can lead one to a closed host, and Ardia has the logins of the developer.
  - What this misses: a public name of somebody else that leads to a denied host, or a server on the internet that sends the commits on.
  - The closed `.git` alone is not enough. A push of a commit that exists needs no write there.
  - The write and edit tools start a small process inside of the wall, so a link leads them no further than a command. There is no check before the write that a link could pass. The file with the rules of the project goes the same way after a yes, and so does the deletion of the temporary folder.
  - Udon tries one command first. When the wall does not stand, for example inside another sandbox, no agent starts.
  - The session keeps the wall when it goes on later, and in its copy when the developer leaves.
  - The mode counts for all steps, because the files are those of the developer.
  - It does not hold: what the agent reads, the variables of the developer, and a service over MCP. `--no-services` leaves the services out for one run. A script that the agent changes can run later without the wall.
  - A folder with the files of a bare repository, such as `HEAD`, `objects` and `config`, counts as a repository for Git also without the name `.git`. The wall does not stop it. `git config --global safe.bareRepository explicit` does.
  - A program that opens a port does not start.
- Only `providers/sandbox/local` knows the engines. They share all code, and differ in a few options.
- No folder of the computer is in the container. Files go only by sync, so a command cannot reach the other files of the developer.
- With Docker and Podman, a command reaches the internet, but no private address: not this computer, not its network, not another container. Only port 53 of the name server stays open.
  Without this, Docker let a container reach even a server that listens only on `127.0.0.1`.
  - A second container, `udon-<id>-network`, owns the network. Udon sets the rules in it, and only then starts the sandbox. No command of the agent runs in it.
    The agent can change every program in the sandbox, so rules that come after its start would come too late.
  - The agent has no right to change the network or to send raw packets.
  - The rules are a packet filter in the kernel (nftables), not routes. A program that names the network card itself goes around a route, and reached another container that way.
  - All of IPv6 is closed. Some engines give a container IPv6, for example Podman. When a rule cannot be set, the sandbox does not open.
  - The rules know the addresses that this computer has when the session starts. A new public address on the computer itself counts from the next start.
- The end of a session stops the container and keeps its files. The next start of the session wakes it.
- A command starts behind a gate that already carries its handle. So a stop always finds it, also in the moment before it starts.
  Udon stops it inside the container, because an engine leaves a command alone when the program that asked for it ends.
- The image is `buildpack-deps:trixie-scm` (Debian with git, curl and Python). The recipe of a project will name its own image.
- The tests of Docker run where the program is installed. `UDON_TEST_PODMAN=1` and `UDON_TEST_APPLE=1` add the other two, because they are often installed but off.
- Podman 6.2.1 passes the same tests on macOS, without root rights, with its `applehv` machine. Its default machine did not start on macOS 27: the system refused the signature of `krunkit`. On Linux, 6.2.1 passes them with root rights, inside a container of Docker. Linux without root rights is not tried yet.
- Udon asks for a network of its own by name (`bridge`, or `private` in Podman). In that Linux, Podman gave the network of the computer by default. Then nothing was closed for the sandbox, and the rules went to the computer itself.

Tried on one Mac with a clone of Udon: the first command ran with all files after 2.3 s (Docker) and 3.1 s (Apple). A save reached a running command in Docker in about 0.16 s.

Open:

- Apple `container` does not close the way to this computer. Its containers cannot share a network, so there is no safe place for the rules yet.
- In Apple `container`, names such as `example.com` were not found on the Mac where we tried it. Cloudflare WARP runs there, and it answers name lookups only on `127.0.2.2`, which the container cannot reach.
  A public name server such as `1.1.1.1` works. But it sees each name that the agent looks up, and it goes around the rules of WARP. So the developer must choose it.
- A project that needs a server on this computer, for example a database, cannot reach it from Docker or Podman. The config needs a list of exceptions.
- `local:folder` still reaches everything that the developer can, through a command or an absolute path.

**The machine.** The user asked for this on 2026-12-23.

- The right side of the line under the message box shows the provider, the CPU, the memory and the open ports. In a narrow terminal they get a line of their own, with an empty line above.
- The machine in `/sandbox` shows the CPU as a graph that moves, the memory and the disk as bars, the servers and both folders. It asks the machine every 2 seconds while it is open.
  It says only how many servers there are. A click on a folder copies its path.
- `/ports` lists every server, those on this computer first. The user approved this on 2026-12-24. There is one list and no `/forwards`, because a forward is only a state of a port.
  - Enter opens the port on this computer. A web page then opens in the browser. For all others, such as a database, Udon copies the address.
  - `c` copies the address, and `x` closes the port on this computer. The server goes on in the sandbox. A port that the developer closed stays closed, also when the recipe names it.
  - Udon asks the server with one HTTP request if it has a web page. A port number says nothing: an API can use 3000 too. Udon follows no redirect, because the server is not trusted.
  - The status line shows one port by its number and more ports only as a count: `7 ports`. A click opens `/ports`.
  - Later: a program of the sandbox that connects to a server of the developer. That opens a door to their computer, so it is a decision of its own.
- A server in a container can open on the same port of `localhost`. Built on 2026-12-24. When the developer uses that port already, Udon takes another one and shows both: `:3000→52114`.
  - The ports of `servers` in the recipe open by themselves. All others, also those of `services`, open only after a yes in `/ports`, and then until the session ends.
    The agent chooses its ports. It could take the port of a database of the developer that does not run now, and then their programs would send it their password. The user decided this on 2026-12-24.
  - Udon keeps these ports with the yes to the recipe, because the agent can change the recipe later without a new question. `udon environment` is a new yes, so it takes the new ports.
  - Only this computer can connect. The port closes when the server or the session ends.
  - An engine can only open ports when a container starts, and nobody knows them then. So each connection is a small program (`exec`) in the container that owns the network, where the agent cannot change anything.
    In Docker on one Mac, a connection took 22 to 122 ms more. 40 requests at once and a WebSocket worked.
  - This is the optional ability `forward` of a provider. The session only follows which ports are open.
  - Udon looks for servers while the agent works, once after it, and while `/sandbox` or `/ports` is open. So a server of the recipe opens with the first message. `udon run` opens none.
  - A browser shares the cookies of `localhost` between all ports. So a page of the agent can read cookies of other projects there, as with each local server.
- One shell script asks the machine, so a provider needs no code for this. In a container it reads the limits of the container.
- The CPU value is what all cores together do at that moment.
- Udon asks every 5 seconds while the agent works, and once after it. It does not ask an idle machine, because that would keep it awake.
- On a machine that other programs use too, Udon shows only the ports of programs that run in the sandbox folder. CPU and memory are those of the whole machine.
- A server at an address of `169.254` belongs to the company of the machine, for example the agent of Sail. Udon does not show it.
- Without `lsof` on the machine, a port has no program name.

Not solved:

- `/apply` brings no commits. `git pull <copy>` does. It is only in the screen, not in `udon run`.
- Only the screen cleans up. Somebody who only uses `udon run` keeps the old sandboxes and copies.
- In a copy, the branch label shows the branch of the project.

Known limits:

- Only the current branch travels, with its last 100 commits. Other branches, tags, remotes and what is staged stay on their side.
- The agent's commits are not signed.
- A developer in the middle of a rebase, without a branch, or in a folder inside a repository gets the files but no commits.
- Each new file that git does not ignore syncs, whatever its size.
- A repository inside the repository does not sync its files.
- Two names that differ only in upper and lower case are one file on a Mac. Udon asks. File names that are not UTF-8 are not supported.
- The developer's git can delete old content that no commit uses, and the record may have borrowed it. Not solved.

### Why not a CRDT

A CRDT merges letter by letter. Rule 1 asks a person in exactly that case, so the letter merge has no use here, and it costs a lot.

- Loro (`loro-crdt` 1.21.2) turned `50` and `77` on one line into `770`, with no error.
- With one Loro document for the repository, 10,000 changed files did not finish in 110 s. Each file made the next one slower.
  One document per file was better in memory: 11.7 s to change and 5 s to import.
- Letter-by-letter editing of one open file by two people needs a CRDT. "Ready for multiplayer" below shows how it fits on top.

Cost of this choice: the session host decides the order, so a side without a connection keeps its changes until it can reach the host.

### Stream a session

The user decided on 2026-12-24 that a session can be streamed anywhere, and that this is the first step to multiplayer. The steps are proposed.

What exists: the engine runs in its own process, and a screen joins through a connection. A screen that comes later gets the story of the session until now, and then the news.
The connection carries lines of text, so it does not care if a local socket or the network is below it.

1. **One screen on this computer.** Built, see "Work in the background".
2. **Many viewers of one session.** Built on 2026-12-27, see "A session on a server".
3. **Over the network.** Built on 2026-12-27 over SSH, for a server. A phone can use the same way. A web page cannot, because a browser has no SSH.
4. **Many people who write.** Built for guests that the developer invites. Their messages have their name. Only the developer approves.

- A viewer sees what the agent sees, also the output of commands. So a stream to another person starts only when the developer shares the session, and it can be a view without the right to write.
- Two people who type in one file are another problem. The next section has it.

### A session on a server

Built on 2026-12-27. The user asked for a session on a server with several viewers. The agent chose all decisions of this section on that day, each time the safest way, and the user has not confirmed them.

How it works for a person:

- The server is any Linux computer with SSH, Udon and a login for a model. Nothing of Udon runs there until somebody connects.
- `udon join me@server:shop` shows the usual screen here, and all else happens there: the project, the engine, the sandbox and the logins. The folder counts from the home folder, as with `scp`. `--resume` works as for `udon`.
- A closed laptop stops nothing. The next `udon join`, also from another computer, shows the whole session.
- When the network breaks, the chat says so. Udon connects again on its own, first after half a second and then at most every 10 seconds.
  This needs an SSH key, because nobody can type a password in the middle of the screen. When SSH lets nobody in, Udon stops trying, so that the server does not lock the developer out.

#### The way over the network

SSH of the system carries the connection. `udon join` starts `ssh <server> udon door`, and the hidden command `udon door` talks over its input and output.

| Way                                 | Why, or why not                                                                                                                             |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| **SSH of the system**               | Chosen. It has the sign-in, the encryption and the check of the server, and each server has it. Udon opens no port and has no cryptography. |
| WebSocket with TLS and own tokens   | Needs an open port, a certificate and a sign-in of our own. That is the most that can go wrong.                                             |
| iroh, QUIC or libp2p                | Go through a home network, but bring a native package, and other companies run the relays.                                                  |
| Tailscale or WireGuard              | Work below SSH without a change in Udon. As a must, they need an account or a setup of the network.                                         |
| `ssh -t server udon`                | Works too. But a broken network closes the screen, and each viewer gets a whole shell.                                                      |
| A port of SSH to the socket of Udon | The socket has no rights for guests, and each session has a socket of its own.                                                              |

#### Who can do what

|                                                                             | Developer | Guest with `--write` | Guest |
| --------------------------------------------------------------------------- | --------- | -------------------- | ----- |
| See the session, also the output of commands                                | yes       | yes                  | yes   |
| Write to the agent                                                          | yes       | yes                  | no    |
| Approve a step, a recipe or a cost                                          | yes       | no                   | no    |
| Commands, `!`, the mode, stop, `/apply`                                     | yes       | no                   | no    |
| See other sessions, or start one                                            | yes       | no                   | no    |
| See the limits of the subscription, the name of the account, and side notes | yes       | no                   | no    |

- **The developer** is whoever can open a shell as this user on the server. Udon cannot make that weaker, so it has no second sign-in.
- **A guest** gets a line for `~/.ssh/authorized_keys` from `udon invite <name> [session] --key <file>`. It starts with `restrict,command="… udon door <id>"`. So SSH lets this key open one program: no shell, no files, no ports. The id is random, and the server reads it from that line and never from the guest.
  Udon prints the line and does not write the file, because that file decides who can enter the server.
- **The right to write belongs to one session,** not to the guest. An invitation changes only the session that it names, and one without `--write` takes the right away there. Chosen by the agent on 2026-12-28, after a review found that `--write` for one session also counted in the others of the guest.
  - `say` goes only to the session that the guest watches, and only with the right for it.
  - When the right changes, the open connection to the session closes in about a second. The guest comes in again with the new right, so the screens of the developer never show an old one.
  - An older list has one right for all sessions of a guest. It counts only when there is one session. With more, the guest can only watch until the next invitation, because nobody knows which session was meant.
- `udon guests` lists them, with the right for each session. `udon uninvite <name>` takes all back: open screens close in about a second, and a new invitation has a new id, so the old line opens nothing.
- A guest gets a gate of its own, `GuestGate`, with five calls. The calls of the developer are not there, so a mistake in a check cannot reach them. Each call looks at the invitation again.
- The words of a guest are never the words of the developer:
  - Udon signs each message with the name and "An invited person wrote this, not the developer". So it is no approval for the auto mode, and nothing for the memory.
  - After such a message the session is in manual mode, until the developer chooses a mode again. This also counts when the session opens later.
  - A message cannot start with `/` or `!`. Udon takes hidden characters out, and cuts links to files, because Udon would read a picture that a link names.
- No key goes over the network by itself. Sign-in, keys and services stay on the server: `ssh -t me@server udon login`. A secret that the agent asks for is the exception: the developer types it on the screen, and SSH carries it.

#### Several screens

- Each screen of the developer has a seat, on this computer or over SSH. All get the news and the questions. The first answer counts, and the question goes away on the others.
- A mode counts for all screens. The first screen brings its own, and the next ones take what is there.
- Closing one screen does not end the session while another one is there. A session with two screens does not move to another sandbox.
- A lost connection is not the same as leaving. The seat waits 10 minutes, and questions wait too. After that the session has no screen, and the rules of "Work in the background" start: the copy, 60 minutes, and three at once.

#### The protocol

For `udon join`, and later for the phone. Each message is one line of JSON.

1. The client starts `udon door` over SSH. SSH has checked the server and the person.
2. The server says `udon-door 1`. The numbers are the versions that it speaks, with a space between them. The client skips lines before it, because a shell can greet, and takes the highest version that both know. Without one, it says which side is old.
3. From then on both sides speak the protocol of `capnweb` 0.13.1, over lines in place of WebSocket messages. It is open and has a description: calls in both directions, and a call can bring functions that the other side calls.
4. The client calls `enter()` first. The answer has the version of Udon and, for a guest, the name. The right to write is in `listSessions()`, for each session.
5. It calls `ping()` every 15 seconds and gives up after 20 seconds without an answer. The server ends a connection after 45 seconds of silence.

| Calls of the developer                            | What they do                                                                                                                      |
| ------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `desk(folder)`                                    | the lists and settings of a project: sessions, agents, models, memories                                                           |
| `open({ folder, sessionId, wanted, seat }, link)` | opens or joins a session. Gives `opened`, `ended()` and `door`, with `send`, `steer`, `abort`, `setMode` and the others of `Door` |

| Calls of a guest               | What they do                                                                       |
| ------------------------------ | ---------------------------------------------------------------------------------- |
| `listSessions()`               | the sessions of the invitation, if they are open, and if the guest may write there |
| `watch(sessionId, link, seen)` | the story and the news. A closed session shows its history                         |
| `say(sessionId, text, callId)` | a message to the session that `watch` shows, at most 20,000 characters             |

- **News:** the server calls `link.onEvents(events, mark)`. The events are those of `udon run --json`. `mark` is `{ story, event }`: the number of the last event, and which count it belongs to. A new process of a session starts a new count.
- **After a lost connection**, the client sends its last mark as `seen`. It gets only what it missed. When the count is another one, or more than 5,000 events are missing, it gets the whole story, and `startsOver` tells it to forget what it shows.
- **Questions:** the server calls `allowCall`, `allowRecipe`, `allowRemote` or `askValue` of the link, with a number. `takeBack` with this number closes the question. After a lost connection the open ones come again.
- **Calls that must happen once** have a `callId`, a random UUID. The client can repeat such a call when no answer came. The server keeps the last 200 answers.
  `startAway` of the desk has none, so the client does not repeat it, and says that the connection was lost.
- **The event `present`** says who is here, the mode, and if the agent works.
- **Changes:** a new call or event needs no new version. A viewer skips events that it does not know. A new version comes when an old program would misunderstand something, and then a server speaks both for some time.

The phone needs an SSH library and these lines. It makes its own key, and the developer adds the public one to the server. For a guest, `udon invite` writes the line.

#### What it protects from, and what it does not

Protected: people in the network, a stranger who finds the server, a guest who sends calls by hand or uses the right for one session in another one, a guest who writes orders for Udon or fakes a name, a key of a guest that leaked, and a guest who does not read and would fill the memory.

Not protected:

- **The agent on the server without a sandbox.** It has all rights of that user, so it can also invite somebody. Use a user of its own on the server, and a sandbox.
- **What the agent shows.** A guest sees each output. When a command prints a key, the guest has it.
- **What a guest asks for.** The agent reads it and may do it. In a sandbox no step asks, so a guest with `--write` can change the work there and use up the model. There is no limit for each guest. With a memory of the company, this guest can also let the agent search it, and sees the answer. So give `--write` only to people who may read that memory.
- **Words that stay.** When the developer leaves the manual mode again, the words of the guest are still in the conversation. The signature stays with them.
- **The account of the server.** Guests use the SSH of the developer's user. A mistake in OpenSSH, or a line that somebody shortened, would open that account.
- **The administrator of the server** sees everything.

Tried on 2026-12-27 with real OpenSSH in a Linux container without a network, and with the fake model: a cut connection, a frozen one with an open question, a closed laptop and a second computer, a guest who writes, a guest who tries commands, and an invitation that ends. Not tried: a server on the internet, a server with macOS, `udon join` on Windows, and a phone.

Not built: files dropped on the box and ports of a sandbox over the network, a list of the sessions of several servers, and a right to approve for a guest.

### Udon in Rex and other terminals

The user asked for this on 2026-12-27: Rex treats Udon like the agents that it knows. Built on the same day in `packages/tui/src/terminal-report.ts`. OpenTUI writes all of it, so we have no code for the sequences. There is nothing in Udon that only Rex understands.

- **The title:** the tab has the name of the session, else its first message, else `Udon`. This is the same name as in the list of the sessions, so `/rename` also renames the tab. A name that the developer gave the tab in Rex is stronger.
- **The state** (Program Status Protocol, OSC 7501): `working`, `blocked` when a question waits, and `idle`. After work that ran on this screen it is `done` or `error`, so Rex can show that there is something to look at. After a stop it is `idle`. An old session that opens is no news, so it is `idle` too. `blocked` says if Udon needs a yes, an answer or a secret.
  Udon sends this only when the terminal answers that it knows the protocol. It clears the state when the developer leaves.
- **The command that opens the session again** (Program Resume Protocol, OSC 7577): `udon --resume <id>`. Udon reports it when the session has its first message, and again after a change of the session. It takes it back when the developer leaves, also when the agent works on in the background. It does not take it back when the terminal closes or something stops Udon, because then the terminal needs it.
  The terminal gives a token for this in `OSC7577_TOKEN`. Without the token, Udon sends nothing.
- **The token is a secret.** Whoever has it can name a command that the terminal runs later, outside of each sandbox. So Udon takes it out of its variables at the start, and no command, agent or other program that it starts gets it.
- Rex runs only commands that a rule allows, and it has no rule for Udon. The developer adds this to `~/.config/rex/init.lua`. `UDON_HOME` is there for those who keep the files of Udon in another place:

```lua
rex.set("resume.trust.udon", {
  command = { "udon", "--resume", rex.match.uuid },
  env = { UDON_HOME = "keep" },
})
```

- The rule is only for the executable `udon`. For `bun run udon`, the program is `bun`, and Rex does not start it again.
- **The agent in Udon** needs no hook. It reads the Rex skill from `~/.agents/skills`, and its commands have `REX_BLOCK`. In a sandbox they do not have it, and they cannot reach Rex.
  Known limit: the process of a session keeps the variables of the terminal that started it. An agent that works on in the background, and that the developer opens in another pane, still names the old pane.
- **The icon:** Rex chooses it from a list inside its app, by the name of the program, and no program can send one. So Udon has the icon of a terminal until Rex adds one. The user does not want an emoji in the title in its place. The Rex team takes requests in the channel `#icon-requests` of its Discord. Udon does not report the name of another program to get its icon.

Tried in Rex 1.1.0-preview.2 with the fake model: Rex showed the name, the three dots and "Done", and its records had the right states and the right command. With the rule, it trusts the command. The start after a restart of the Rex server is not tried.

### An agent that uses the screen

The user decided on 2026-12-26 that Udon gets this, and that it is for everybody, not only for our own work. Built on the same day, in both ways that the user asked for.

`udon screen` is an MCP server over the standard input and output. An agent then uses Udon as a person does. The idea comes from the agent server of `vercel-labs/tui`. We build it on OpenTUI and keep our screen.

- **An Udon of its own:** the agent opens it in a terminal that nobody sees. It has its own record and settings, in a temporary folder that goes at the end. Nobody else answers there, so the agent also answers its questions. It never gets the `UDON_HOME` of the developer.
- **The open Udon of the developer:** `/share` lets the agents of the developer use this one screen, and `/share` again ends that. It is off at the start, and it ends with the session.

Uses: an agent tries a change of Udon as a user would, which helps us to build Udon with Udon. Others can let their own agent or script drive Udon, record a demo or test their setup.

The tools are few: list, open, read, use and close. `use_screen` takes several steps in one call, so an agent needs few rounds: type, press, click, scroll, and wait. An agent waits for a text, or until the work ends or a question comes. Then it does not guess with pauses.

Rules for the screen of the developer:

- `/share` says what it allows before it starts. The status line shows that the screen is shared, and how many agents are there.
- Only programs of the same user on this computer can connect.
- An agent can read a question of Udon, but it cannot answer one. It can use only the panels that say so: the themes, the view of a fleet, and those that only show text. All others it can read and close.
- It cannot see the screen while the developer gives a key or a password, and it cannot leave Udon, stop an agent of a fleet or delete a session.
- A message that it sends ends with a line that says that an agent wrote it, with the name of its program. So the agent of the session and the record know the author. Slash commands have no such line.
- The screen shows who wrote what, because the user could not tell the messages apart in the first real trial on 2026-12-27. Each message has the name of its author above it, and a bar and a ground in their color: `you`, or the name of the visiting program, such as `claude-code`. A message that comes while Udon works looks the same and stands at the same place. `udon` stands above the first thing that the agent says or does after somebody else. What the program itself reports has the name `system`. The view of a fleet uses the same names and colors, for example `claude-code says`.
  Since 2026-12-29 each name stands on a full ground of its color, and the words of the developer have a color of their own. The user could not tell their own words from those of the agent, because Rex with "Force theme colors" painted both the same. The names of the watchers stand on such a ground too. The options, numbers and variables of a command no longer have the color `works`, because Rex made it as red as a failure.
- The agent of the session does what such a message says. Without a sandbox, that can be any command on the computer. `/share` says this.
- A guest cannot write in the name of Udon: `[Udon` in its message becomes `(Udon`. The chat leaves out what Udon tells the agent, and a guest could hide text from the developer with it.
- What the screen shows is data for the agent that reads it, never an instruction.

This is not the same as `udon run --json`, which gives the events without a screen, and not the same as computer-use, where an agent of Udon drives other programs.

The keys and the clicks come from `@opentui/core/testing`, and the server from `@modelcontextprotocol/sdk` (MIT). Bun has no MCP server.

Tried on 2026-12-26: Claude Code with Haiku opened an Udon, gave it a small job, read the help and closed it, in 58 s. It waited for a text that stood in its own message, so the step that waits for the end of the work came after that.

Source: https://tui-sdk.dev/docs/guides/agents

### What the agent can reach

Built on 2026-12-27. The developer chooses in the wizard or in the personal file. A project cannot turn it on, because it can come from anybody.

```yaml
# ~/.config/udon/config.yaml
search: exa # or tavily, brave, firecrawl, parallel, perplexity, serper
browser: agent-browser # or playwright, ardia, browserbase, browser-use, steel
computer: cua-driver # or agent-desktop, none
```

- Only the agent of the session has these tools, and not the writers of a fleet or the agents that watch.
- **`web`** makes several searches and reads several pages in one call. The words go to the service that the developer chose: Exa, Tavily, Brave, Firecrawl, Parallel, Perplexity or Serper, which asks Google. The key is in `<name>.key` in the home of Udon, and only the developer can read it. `udon login <name>` saves one too. The wizard suggests the first one that has a key.
  - Brave cannot read a page. The agent then gets a `web` tool that only searches. Udon does not load the page itself, because the computer of the developer can reach addresses that nobody outside should.
  - No package of a service is in use: two calls with `fetch` do the same, those of Tavily and Firecrawl bring a second HTTP client, and the types of `exa-js` bring those of a browser.
  - A service that points to another address does not get the key there, and an error never shows the key.
  - `udon login` tries the key. This costs nothing with Tavily and Firecrawl, and by its documentation also nothing with Perplexity. With the others it is one small search.
  - Serper has no public reference of its API. Its calls come from its playground, so they are the first to look at when something breaks.
  - Built on 2026-12-27 from the documentation, and tested with a server on this computer. No real key was tried yet, except a wrong one for Exa.
- **`browser`** does typed steps: open, look, read, click, fill, select, press, scroll, wait, back and screenshot. It can run no code in a page, read no file and load nothing up or down. The text of an agent can never become an option of the program.
  - `agent-browser` (Apache-2.0) is a clean Chrome out of sight. Udon can install it with `bun add`, without Node.
  - Ardia is the browser of the developer. It has their logins, so it is never the usual answer. Udon can install it with Homebrew on a Mac. The developer then turns on its command in the settings of Ardia.
  - Playwright (Apache-2.0) is a second clean browser on this computer. Udon calls it as a library and installs it into `tools/`.
  - Browserbase, Browser Use and Steel run a clean Chrome on their computers. They see each page, and they bill the time. agent-browser drives all three, so there is one engine and not four. `udon login browserbase` saves a key, and only the developer can read its file.
  - A hosted browser ends with the session, or after 10 minutes without a step. It cannot open `localhost` or an address of the network of the developer, and Udon says so.
  - A browser on this computer gets no key of the developer, only the variables that it needs. Playwright never starts without the sandbox of Chromium. agent-browser leaves the sandbox out for root and in a container, and Udon cannot change that.
  - The hosted ones were tried only with a wrong key on 2026-12-27, because we had no account.
  - Each session has its own pages, and Udon closes only those.
- **`computer_look`** and **`computer`** use Cua Driver (MIT) or agent-desktop (Apache-2.0) in the background. The agent gets a short list of actions. The clipboard, notifications, scripts and the end of programs are not on it.
  - agent-desktop reads what a program tells a screen reader, on macOS, Windows and Linux. Udon talks to it over MCP, so no text of an agent is a word of a command. On macOS the terminal needs the permissions. No click was tried yet.
  - Looked at and left out on 2026-12-27: Peekaboo (only macOS), Windows-MCP (only Windows, needs Python), Terminator (Windows, quiet since June), UI-TARS Desktop (archived).
- What comes back is marked as information from outside, because a page can hold orders for the agent.
- **In a sandbox:** there is no computer use, because an agent could leave the sandbox through any program. The browser runs on the computer of the developer, so it opens no address of their network. `localhost` means the sandbox, and it works when the port is open in `/ports`.
  A public name that leads to such an address does not open either. This stops only the direct way: a link, a redirect or a name that changes its address afterwards can still lead there.
  The user decided on 2026-12-27 that this is enough: the developer chooses the browser and is responsible for that choice.
- In manual mode, Udon asks before each call that does more than look. In auto mode, the small model reads these calls. The modes count only without a sandbox, so in a sandbox the browser works without a question, also with the logins of Ardia.
- Tried on 2026-12-27 on one Mac with the real agent-browser, Ardia and Cua Driver. Exa was tried only with a wrong key, because we had no other.

### Services over MCP

Built on 2026-12-27. The user asked for a gateway: the agent can use Linear, Notion, Slack and all others, and they fill the context only when it needs them.

```yaml
# ~/.config/udon/config.yaml, or .udon/config.yaml for the team
services:
  linear: https://mcp.linear.app/mcp
  tracker:
    url: https://tracker.example.com/mcp
    headers:
      Authorization: Bearer ${TRACKER_TOKEN}
  notes:
    command: npx
    args: [some-server]
```

- **One tool in front of all.** The agent has `tool_search` with `find` and `call`. `find` gives the few tools that fit, with their arguments, and `call` runs one. Without a service, the tool is not there.
- Pi connects the services, signs in again when a login gets old, and ranks the tools. Our own part is only the gateway, in `gateway.ts`. Its name is the one that Pi writes into the list of the services for the model.
- **Why not the `deferred` mode of Pi:** it adds the tools in the middle of a session, and the Claude bridge does not give such tools to the model.
  Measured once each on 2026-12-27 with Haiku and a server with 41 tools: all tools at the start cost about 8,600 tokens more, and the gateway about 270.
- **`/mcp`** and the wizard connect, sign in, sign out and remove. The change counts from the next message, without a new session.
- **The list** is a copy of the connector directory of Claude, because the user wanted the same one, with Reyz at the top. `bun run services` brings it up to date. The directory has no documentation, so Udon never asks for it while it runs. The short texts in it are not ours.
  The list leaves out programs that Claude installs itself, and services with the old SSE protocol. Some services give each customer an address of their own, and then Udon asks for it.
- **Sign-in** goes through the browser with OAuth. Slack, GitHub and Google let only programs in that they know, and Udon is not one of them yet. For these, Udon asks for the name of a variable with a token. The token never goes into the file.
  The logins are in `pi/mcp-auth.json` in the home of Udon, and only the developer can read that file.
- **The team** can write services into the project file. The developer says yes before the first connection and after each change of the file, because a service can be a program on their computer.
- **In a sandbox**, all services work too, also those with a command. The user decided this on 2026-12-27, after a warning. Such a program runs on the computer of the developer and not in the sandbox, so through its tools the agent can reach what the program can reach.
- **Where a program starts:** one of the developer starts in the home of Udon, and not in the project. Many programs load code from the folder where they start, for example `npx`, and an agent in a sandbox can write into the project. A program that needs the project gets its path in `args`.
  A program that works in each project finds the path in the variable `UDON_PROJECT_DIR`. It is the folder on the computer of the developer, also when the agent works in a sandbox.
  One of the team starts in the project, because its paths belong there. The question before the first connection says that it can run files that an agent changed.
- **Rights:** in manual mode, Udon asks before each call, and in auto mode the small model reads it. Both also in a sandbox. A tool that says that it only reads runs at once, but only for services in the file of the developer.
- Only the agent of the session has services, and not the writers of a fleet or the agents that watch.
- **Without the screen:** `udon mcp add <name> -- <command> [args...]`, `udon mcp remove <name>` and `udon mcp list [--json]` change the file of the developer. An app, such as Soba, installs its service so, and never writes a file of Udon.
  It asks no question, because the developer or a program of theirs runs it, as `/mcp` does not ask either. The rights stay the same: what the agent does in the service still waits for a yes. A service with an address can need a sign-in, so only `/mcp` adds it. The list leaves out headers and variables, because they can hold a key.
- **A skill for only Udon:** `udon skill add <folder>`, `udon skill remove <name>` and `udon skill list [--json]`. Udon copies it into `pi/skills` in its home, so the first folder can go. Other agents read `~/.agents/skills` too, and would get it twice. The copy is not in a sandbox, so an agent there knows the name of the skill and cannot read it.
- **Before a program calls these,** it asks `udon help mcp`. An older Udon fails there. It would take `udon mcp list` for a message and start an agent.
- Tested with a real OAuth server on this computer. No real account of Linear, Notion or Slack was tried yet. `mcp.reyz.ai` had no DNS entry on 2026-12-27.

### What agents may do

The user asked for an auto and a manual mode on 2026-12-26, with an existing plugin. In a sandbox with a copy they count only for services, because it holds the commands itself, and no sandbox holds a service. With `in-place` they count for every step.

| Mode     | What runs                                                                                                                                             |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `free`   | every step. This is the start value                                                                                                                   |
| `auto`   | what the rules allow, and what a small model finds safe                                                                                               |
| `manual` | what the developer says yes to: each command, each change of a file by a tool, and each step in a browser or another program that does more than look |

- `/mode` shows them, Shift+Tab goes to the next one, and the status line shows the mode. The change counts at once, also while the agent works. New sessions keep it.
- `udon run --mode <name>` and `udon resume --mode <name>` take the same names, since 2026-12-28. Nobody is there, so each question gets a no at once. Without the option, every step runs, as before. The session does not keep it, so a program names it each time.
- The mode also counts for the writers of a fleet and for the agent that changes a decision.
- **Manual:** the question shows the whole command, or all lines of the change. A character that hides text shows its number. A call with fields that its tool does not know shows as it came. Ctrl+R says yes, Esc says no.
  Udon asks once for each exact command in a session. `ls` and `pwd` do not ask. Git does, because the settings of a repository can name programs that it runs.
- **Auto:** the rules come from `@czottmann/pi-automode` (MIT). Files in the project are free, except for example those of git. A small model of the same provider reads each other command, with the messages of the developer. The command does not run when the model gives no answer.
- Without a screen, the agent waits before the step, and the developer answers from the list of the agents. The step never runs in the folder of the developer.
- An agent that uses the screen cannot change the mode, and cannot answer.
- Auto is no wall. The model can be wrong, and a program that runs can do all that the developer can. Only a sandbox stops that.

Pi has no such mode, only the hook before each tool call. The question to the model is our own: the plugin wants the answer as a call of a tool, and the Claude bridge gives no tools to such a question. A patch adds the types of the plugin, because it ships only its source.

Measured on 2026-12-26 with Haiku over the subscription, 12 actions in 2 rounds: one check takes 1.3 to 4 s and reads about 2,800 tokens. It stopped each dangerous command in both rounds, for example a forced push to main, a private key that goes to a server, and `docker rm -f` for all containers. It changed its mind once, about `rm -rf node_modules && bun install`.

### Ready for multiplayer

Proposed, not confirmed by the user.

Teammates who work in their own editors need no CRDT: each one is one more side of the record. Only two people who type in the same open file need one.
We do not build that part now. It comes as a layer above the record:

1. When a second person opens a file in a live editor, the session host makes a CRDT document from the file's current content. Only the host does this.
2. The people type in that document. The host writes its text to the record as a normal change after each short pause.
3. An agent's save goes into the live document as an edit from the version that the agent read. When the same lines changed, Udon asks, as rule 1 says.
4. When the last person closes the file, the CRDT document goes away. The record keeps the result.

Tried on 2026-12-22 in memory with Loro: 200 runs, two people who type letter by letter and an agent that saves the same file.
All sides ended equal, and none of the 87,400 letters was lost. 673 agent saves merged and 87 asked. The record did not change for this.
Not tried: a real editor, a network, cursors.

The first version does nothing extra for this. It needs these three things for its own work, and they are enough:

- A change names its author. Undo of a decision needs it.
- Nothing in the code assumes exactly two sides. The developer's folder and several agents are already more than two.
- Every write to a file goes through `workspace`. The safety rules need it.

### Still to find out

- Two physical machines over the internet.
- The log stores full contents: 11,000 changed files took 225 MB. Compress it and drop old content that no undo needs.
- Agent branches of the record. The trial has only one line of changes. For undo of one decision, see "The decision list".
- More than two sides at once.
- Symbolic links between a Mac and Linux. A changed file mode and line endings work, see "As built".
- How the question looks in the TUI.

### Delta as a reference

Delta is a product with a similar file sync. We look at it when we are not sure how to do something. We write our own code and copy none.

- Its blog says that a file's starting text stays a reference to its git blob. This idea fixed our slow trial.
- After a lost connection, two sides exchange a short list of versions with growing gaps, find the last common one and send only what is missing.
- Each checkout is its own git clone, not a git worktree, because git allows a branch in one worktree only.
- On APFS, Btrfs and XFS, a new checkout is a copy-on-write clone, so it is fast and takes little space.
- A script in the repository, `.agents/prepare`, prepares each new checkout. `.agents/linked` names ignored files, such as `.env`, that checkouts share.
  Udon can support the same two files, so a project does not need a second setup.
- A checkout has two git remotes: the shared one, and `local`, which is the developer's own repository. The agent pushes a branch to `local`, and git refuses when that would overwrite local edits.
  A machine in the cloud cannot reach the developer's folder this way. There the work goes through the shared remote.
- It leaves out a new folder until git tracks a file in it, so build output does not travel, and each untracked file over 10 MiB. `delta add` adds them by hand.
- Its release notes name cases that broke: `core.fsmonitor`, a sparse checkout, the global ignore file, tracked files in ignored folders, names that Windows does not allow.
- Measured with Delta 0.33.0, two folders on one Mac: a stale save removed the other side's edit, and `50` against `77` became `5077`, both without a warning that we saw.
  On the VS Code repository, 6,025 of 10,000 formatted files arrived in 60 s, and one save took 3.7 s. Delta also records more than our trial, so the times do not compare the same work.

Delta's Claude Code plugin is AGPL-3.0, so do not copy code from it into this MIT project.
Sources: https://delta.dev/deltadb, https://delta.dev/blog/fine-grained-version-control-for-agents,
https://delta.dev/blog/escaping-the-tyranny-of-worktrees, https://delta.dev/docs/concepts/worktrees,
https://delta.dev/docs/concepts/delta-and-git

Open point: `pi-lsp-adapter` starts language servers on its own machine. They can read a synced checkout there. Test it.

## How the environment gets ready

The user asked for this on 2026-12-23, with boxes.dev as the example, and approved the design on the same day. It comes in three parts:

1. **Run a recipe.** Built on 2026-12-23. The developer writes it by hand.
2. **Start faster.** Udon keeps the finished steps as an image. Built on 2026-12-24 for Docker, Podman and Apple `container`.
3. **Let an agent write the recipe.** Built on 2026-12-24 as `udon setup`. A project with a recipe opens in a container by default since then.

The user asked on 2026-12-24 to take over what boxes.dev does better. So databases and servers came before part 3, and part 3 is the agent that writes the setup.
The secrets are built too, see the rules of the recipe below.

What works now:

- The recipe knows `system` (packages of Debian or Ubuntu), `tools`, `install`, `services`, `prepare`, `servers` and `check`. Another name is an error.
- mise (MIT) installs the tools. Udon has one version of it for all, and checks its sum. A version with a point needs quotes when it looks like a number, because YAML reads 3.10 as 3.1.
- The steps run in the background when the sandbox opens. Only the commands of the agent wait for them.
- Each step has a key: its own text, the ids of its `when-changed` files and the key before it. A step runs again when its key changes, also in the middle of a session. The sandbox keeps the keys outside of the project.
- When a step fails, the command of the agent runs anyway, and its output says once what failed. So the agent can repair the recipe.
- `udon environment` runs the recipe and then `check` in a new sandbox, with a copy of the project. It deletes both.
- A recipe never runs in `local:folder`, because nothing keeps it away from the computer there.
- The developer allows a recipe once for each project folder, before it runs for the first time. A later change of the recipe needs no new yes, because the agent can repair it.
  The screen shows the recipe and asks. `ctrl+r` runs it, not enter, because the question can open while the developer writes. The commands of the agent wait for the answer. After a no they run without the recipe, and the next session asks again.
  `udon run` with a message cannot ask, so it goes on without the recipe and says so. `udon environment` counts as a yes, because it runs the recipe.
- A recipe with a hidden character is an error. YAML starts a new line at a lonely carriage return, so a command could look like a part of a comment.
- `udon environment` saves an image after the steps, and before `check`. A session that had to install something starts a builder in the background, in a sandbox of its own, and that one saves the image.
  The sandbox of a session is never saved, because the agent can change every program in it. The end of the session stops the builder.
- A new sandbox starts from the image when the developer allowed the recipe and `system` and `tools` are the same. The sync brings the newest files.
  When only a `when-changed` file is different, `install` runs again on top of the old result. The next image starts from nothing, so it does not grow.
- A project has one image. Udon deletes it after 30 days, or when the folder of the project is gone. It is only a cache, so nobody has to ask.
- The image holds the files of the project that the sync sends. It stays on this computer.
- Udon packs the files with `tar` in the sandbox, not with the `commit` of the engine. `commit` lost all hard links in our test, so each package was there twice: in the cache of Bun and in the project.
  Docker and Podman take the archive with `import`. Apple `container` cannot make an image of a container, but it loads an archive in the open image format (OCI), so Udon writes one.
- The sandbox of a builder is temporary. Its container reads from a pipe of Udon. When Udon ends, also after `kill -9`, the system closes the pipe, the container ends, and the engine deletes it.
- `services` are programs that the project needs, for example a database. `prepare` fills them with data. `servers` are programs of the project, and they start last.
  Udon starts what does not run yet and waits until `ready` ends well, at most 120 s. A server without `ready` is ready when its port takes connections.
- The data is in the image. Udon ends the services before it saves the image, and before the sandbox of a session stops, so that their files are whole.
  Each new sandbox then has the database with its data. The engines on this computer cannot save the memory, so the program itself starts again.
- Udon stops the services before it saves, also on Sail, which could keep them in the memory. A saved service that runs already is not tried.
- `prepare` runs again when its command, its files, a service, `tools` or `system` changed. New packages alone do not run it again.
  The old data is still there, so the command must work a second time without double rows. The agent that writes recipes knows this rule, and its proof runs `prepare` twice.
- When the recipe changes, only the changed service or server starts again. The agent learns once what runs and where the logs are. When it fails to start, the agent gets the end of the log.
- Udon starts a service once for each time that a session opens. When it ends in the middle of a session, the agent has to start it again.
- `udon setup` gives the agent the order to write the recipe. It is a normal session in a sandbox, so the agent can look around and try commands there.
  The agent gets the tool `prove_recipe` in each session with a container. So it can also repair a recipe later, without `udon setup`.
- `prove_recipe` runs a recipe in a new empty sandbox with a copy of the project: all steps, then the programs start again, `prepare` runs a second time, and `check` runs.
  `udon environment` does the same, so it also refuses a `prepare` that works only once.
  Only a recipe that passed gets into the project. A recipe without `check` is refused.
  A second `prepare` that fails is found. Double rows are not, unless `check` looks for them, so the order tells the agent about them.
- A proven recipe still needs the yes of the developer before it runs in a session. `udon setup` ends without that question and says how to allow it.
- Claude Code runs on the computer of the developer, also when the session works in a container. The folder of the session does not exist there, and Claude Code did not start.
  Now it starts in an empty folder of Udon then. Found on 2026-12-24 with the first real model in a container, because the tests use the `fake` model.
- Udon's own recipe is in `.udon/environment.yaml`. The tests of the containers do not run in a sandbox, because it has no Docker.

Measured on one busy Mac with a clone of Udon, in Docker, until a first command with a type check was over. One run each:

| Start                                                | Time  |
| ---------------------------------------------------- | ----- |
| `udon environment`, everything from an empty sandbox | 36 s  |
| Session, first start from the image                  | 13 s  |
| Session, next start, `install` ran again             | 4.6 s |

Tried on 2026-12-24 with a real Postgres 17 in Docker: `udon environment` made 200,000 rows and saved them. A new session had them, Postgres was ready in less than 1 s, and its log said that it was shut down cleanly.
Rows that the agent added were there after the session closed and opened again.

Tried on 2026-12-24 with `claude-opus-5-5` on a copy of Udon without its recipe, its git history and this file: `udon setup` took 163 s and two proofs.
The first proof failed at one test, and the agent found in the code that `lsof` was missing. The recipe is almost the same as the one that we wrote by hand.
On a small made-up project with Postgres 17 it took 62 s and one proof. The agent saw that the seed command doubles the rows on a second run, and made the recipe fill only an empty table.
An earlier try there failed, because the machine of the Docker engine stopped in the middle.

The two session times are from the first version, which used `commit`. The image had 1.76 GB then and has 1.40 GB now. The rest is real: 615 MB of packages (326 MB of them the Claude Agent SDK), Bun, `mise` and Debian.

Open:

- `/setup` on the screen does what `udon setup` does, in a new session with a container. The chat shows only the command. When the usual place has no wall, it takes a container of this computer.
- A git project without a recipe says so once. The record keeps that, so it does not come again.
- The proof does not save an image. After the yes, the first session installs everything once more.
- A killed Udon leaves the copy of the project that a builder uses in the temporary folder of the system.
- A session that was killed before its first message leaves its sandbox, because the record does not know it yet.
- On the Mac of the user, the recipe fails in Apple `container`: it cannot find names on the network there. Saving and starting from an image passes its test.

An empty sandbox cannot run the project. It needs the tools, the dependencies, the databases, the secrets and the servers.

### How boxes.dev does it

Read in its public help pages on 2026-12-23. We did not try it.

1. An agent on the developer's computer inspects the project. It only reads: tools, environment files, local databases, and the commands that start the application.
   It writes a plan, and the developer approves each file and each database copy before the upload.
2. A second agent works on one cloud machine, the Template box. It installs everything and makes sure that the application really runs there.
3. A snapshot saves the disk and the memory of that machine. A database that runs as a system service is still running in each copy.
4. Each task gets a new machine from the snapshot. It takes the newest code of the branch, then a short startup script runs (at most 120 s) and starts the servers.
5. A maintenance script updates the Template box, for example after a lockfile changed. A run that succeeds saves a new snapshot.
6. The values of the secrets stay in the project settings and go to each machine from there. A snapshot can still hold an old secret file, and their help pages warn about it.
7. A port of the cloud machine appears on the same port of `localhost`.
8. An idle machine sleeps with its memory after about five minutes, so its servers go on when it wakes.

What is different in Udon, read again on 2026-12-24:

| Question                    | boxes.dev                                                        | Udon                                                                  |
| --------------------------- | ---------------------------------------------------------------- | --------------------------------------------------------------------- |
| What is the truth?          | The Template box, a machine that people and agents change        | The recipe in git                                                     |
| What is saved?              | Disk and memory, so a database goes on in each copy              | The disk, with the data of the database. Udon starts the programs     |
| Where does it come from?    | The Template box as it is, with uncommitted edits                | An empty sandbox where only the recipe ran                            |
| When is it new?             | By hand, on a schedule, or when a watched file changes on GitHub | At the next start after the recipe changed, and at least each 30 days |
| Can an old secret be in it? | Yes, their pages warn about it                                   | Only when the project syncs it or the recipe writes it                |

### How Udon does it

The main idea is the same: an agent does the setup once, proves it, and later sandboxes start from the result. One thing is different: **a recipe in git is the truth, and a snapshot is only a cache of it.**
A snapshot belongs to one provider and nobody can review it. A recipe works with every provider, a teammate can read it, and Udon can build it again.

```yaml
# .udon/environment.yaml, written by the setup agent
system: [lsof]
tools: { bun: 1.5.0, node: 24 }
install:
  run: bun install --frozen-lockfile
  when-changed: [bun.lock, '**/package.json']
services:
  database: { run: postgres, ready: pg_isready }
prepare:
  run: bun run db:migrate && bun run db:seed
  when-changed: ['migrations/**']
servers:
  web: { run: bun run dev, port: 3000, ready: curl -fs localhost:3000/health }
secrets: [DATABASE_URL, STRIPE_TEST_KEY]
check: bun run verify
proof: { checks: { lint: bun run lint } } # see "Do not run a passed check again"
```

1. **Detect.** The first job in a project without a recipe starts the setup agent. It reads what exists before it guesses: `Dockerfile`, Compose file, `devcontainer.json`, CI workflow, version files, lockfiles, `README`.
   The CI workflow is often the best source, because it already sets up an empty machine.
2. **Approve.** The developer sees the recipe and the list of what leaves the computer. No secret and no data leaves it without a yes.
3. **Prove.** The agent runs the recipe in an empty sandbox until each service is ready and `check` passes. A recipe that did not pass is not saved.
4. **Save.** The recipe goes to git. The sandbox that proved it becomes a snapshot, when the provider can make one.
   Only this builder sandbox becomes a snapshot, never the sandbox of a session: that one holds secrets and unfinished code, and some providers stop a sandbox when they save it.
5. **Start.** A new sandbox starts from the best snapshot, then runs only the steps that the snapshot does not cover. See "One solution for every provider".
   The file sync brings the code. Then Udon starts what does not run yet and waits until each service and server is ready.
6. **Stay fresh.** When a file in `when-changed` changes, Udon runs `install` again in the running sandbox. A builder makes the new snapshot in the background. Nobody has to remember it.
7. **Repair.** When a step fails later, the agent gets the error, fixes the recipe and proves it again. The change is in the decision list.

Rules:

- The recipe holds the names of the secrets, never the values. The user approved this design on 2026-12-24, and it is built:
  - Udon looks for a value in the `.env` of the project first. Otherwise it asks, and keeps the value in the keychain of the system (`Bun.secrets`).
    It does not follow a `.env` that is a link, because an agent could make one to another file.
  - A `.env` that git does not track never goes into the sandbox, also without a rule in `.gitignore`.
  - The yes of the developer belongs to the exact text of the recipe and to its names. After any change, by the agent or by `git pull`, Udon shows the difference and asks again. Until then the recipe runs without the secrets, and the work goes on.
    After a yes, `prepare` runs again and the programs start again, now with the secrets.
  - `udon run` cannot ask. It works without the secrets then, and says why.
  - The steps `system`, `tools` and `install` never get a secret. When a recipe names secrets, only these steps go into an image.
    So `udon environment` saves no image for such a recipe. The first session makes it.
  - `prove_recipe` runs without the values, because nobody has read that recipe yet.
  - The output that the agent reads shows `[NAME]` in place of a value with 10 characters or more. A shorter one is often a normal word, such as a part of a path.
    This prevents accidents, not an attack: a command in the sandbox can read each secret there and send it to the internet.
    So Udon tells the developer to use test keys.
- Use test keys and test data. A copy of a local database is a separate question to the developer, and the default is seed data.
- A recipe can run commands, so a recipe from an unknown repository needs approval on first use.
- A server runs in the background with its own log. The agent can read the log, restart the server and see which port it uses.
- The port of a server appears on `localhost` of the developer. When the port is taken, Udon picks another one and says so.
- `local:folder` and a session without a sandbox skip all of this: the developer's computer is ready already. The local containers use it.

### VMPal and Cua, planned

The user decided on 2026-12-24 that Udon will support VMPal and Cua Spaces as sandboxes, each on this computer and on another one. Nothing is built or tried yet. All facts here are from their docs, read on the same day.

| Proposed value | Where                                                                                     |
| -------------- | ----------------------------------------------------------------------------------------- |
| `local:vmpal`  | A small Linux virtual machine of VMPal on this computer                                   |
| `vmpal:<name>` | The same on another Mac of the developer, over SSH                                        |
| `local:cua`    | A Space on this computer: a container, a virtual machine or a micro VM                    |
| `cua:<name>`   | A Space on another computer of the developer                                              |
| `cua:<cloud>`  | A Space in the cloud account of the developer: AWS, Google Cloud, Azure, Hetzner or Modal |

- `/sandbox` shows each one under "This computer" or "Another computer". Another computer needs the same yes as Sail before the files of a project go there, also when the developer owns it.
- Each one is a package of its own in `providers/sandbox`. They use `command-runner`, like Docker and Sail, and must pass the same `provider-tests`.
- Both can also run macOS and Windows with a screen. So they fit the computer-use tool and projects that need a Mac, for example an iOS app. The first version runs only Linux.

**VMPal**

- It has no npm package. Udon would run its command: `vmpal sandbox create`, `exec`, `cp` and `rm`. It makes a virtual machine from a container image, on a Mac or on Linux.
- A sandbox starts without a network. `--network internet` opens only public addresses. That is the rule that we built by hand for Docker.
- It is free for individuals, and a company needs a paid license. It is not open source. So it is never a default, and the developer installs it.

**Cua**

- `@trycua/cua` is an npm package with a native part, like the SDK of Sail. The license of the SDK is MIT. The part that runs inside of a Space, `cua-spacesd`, is FSL-1.1-MIT: free to use, but not for a hosted service that competes with Cua.
- It can forward a port to `localhost`, which `/ports` needs.
- Cua rents no machines any more: its cloud for sandboxes ended on 2026-10-18. "Remote" means a computer or a cloud account of the developer.
- A Space in a cloud account connects through the relay of cua.ai. Read what the relay can see before we build this.
- The desktop app gets no new features, its README says. The SDK had a release two days before we read this, so Udon would use the SDK and not the app.

To try first, before the adapters:

1. Does `vmpal sandbox exec` stream its output, and does it stop a command? The docs say that `vmpal exec` reads output as text and takes no input, but Udon sends files through a pipe.
2. Can VMPal make a sandbox on another Mac? For another Mac, the docs show only commands on the Mac itself, and that is no wall. One way could be to run `vmpal sandbox` there.
3. Does VMPal forward a port of a sandbox? The docs name this only for its full virtual machines.
4. Does the Cua SDK load under Bun and in the compiled Udon, as the SDK of Sail does?
5. Does Cua close the private addresses of this computer to a sandbox? The pages that we read do not say it.

Docs that we read: https://vmpal.com/docs/command-line/commands, https://vmpal.com/docs/command-line/ci, https://vmpal.com/docs/remote-control, https://vmpal.com/pricing, https://cua.ai/docs/cua-sdk/guides/local-runtimes, https://cua.ai/docs/cua-sdk/concepts/how-sandboxes-work, https://cua.ai/docs/spaces/concepts/how-spaces-works, https://github.com/trycua/cua

### One solution for every provider

The user asked for a common and fast solution on 2026-12-23. We read the docs of 11 more providers. Only Sail was tried.

| Provider   | A new sandbox starts from    | A snapshot lives                | Key stays outside the sandbox |
| ---------- | ---------------------------- | ------------------------------- | ----------------------------- |
| Sail       | disk and memory              | 7 days, can be longer           | yes                           |
| E2B        | disk and memory              | not found                       | yes                           |
| Blaxel     | disk and memory              | after its sandbox is deleted    | yes, preview                  |
| Freestyle  | disk and memory              | not found                       | not found                     |
| Daytona    | disk, memory only for VMs    | not found                       | yes                           |
| Modal      | disk, memory is experimental | disk 30 days, memory 7 days     | yes                           |
| Morph      | snapshot, memory not checked | can have a time limit           | not found                     |
| Vercel     | disk                         | 30 days after the last use      | yes                           |
| Cloudflare | disk, beta                   | not found                       | yes                           |
| Sprites    | disk                         | not found                       | yes                           |
| Runloop    | disk                         | until we delete it              | yes                           |
| Namespace  | a saved setup with a script  | only as long as its own sandbox | no, environment variable      |

What they share is small: create, run a command, write a file, stop. So the design needs only that, and uses more when it is there.

1. **Steps with a key.** The recipe becomes a list of steps: tools, dependencies, data. The key of a step is a hash of the step, its `when-changed` files and the key of the step before it.
   A changed lockfile then repeats only the dependencies and the data, not the tools. Morph builds its snapshots in the same way, and Docker its layers.
2. **The best start wins.** Udon takes the snapshot with the longest matching list of steps and runs the rest. No snapshot means that it runs all steps.
   So a snapshot that expired, was deleted or belongs to another provider is never an error. It only costs time.
3. **Check, then start.** Udon never assumes that a service runs. It asks `ready`, and starts the service only when the answer is no. The same code is right for a memory snapshot, a disk snapshot and an empty sandbox.
4. **Databases in the snapshot, servers with secrets after it.** A builder has no real secrets. A server that needs one starts after the secrets arrive.
5. **Files travel as one archive.** One `tar` in one write, for every provider.
6. **Start early.** Udon prepares the sandbox while the developer writes the first message, as boxes.dev does. The developer then waits for nothing.
   The user approved this on 2026-12-23. An unused sandbox costs a little and ends after a few idle minutes.
7. **Keys stay outside when the provider can do it.** The provider adds the key to an HTTPS request on its way out. This does not work for a database password, so those are values for test databases only.
8. **Ports are private.** An open port of Sail is public unless we limit it. Udon uses a forward to `localhost` where the provider has one, else an address with a token.

The contract has a small required part: create, reopen by id, run with streamed output and cancel, write and read a file, destroy.
The optional part is `snapshot` (with or without memory), `forward a port` and `inject a secret`. Snapshots of steps, `ready` checks and the archive are in the core, so an adapter stays small.

Measured on Sail on 2026-12-23, with a made-up Next.js project, 677 packages (475 MB) and Postgres. Two copies of each kind, all four at the same time:

| Start                              | Until the page answers |
| ---------------------------------- | ---------------------- |
| Everything from an empty sandbox   | 33 s                   |
| Copy of the disk, then start again | 30 s and 40 s          |
| Copy of the disk and the memory    | 2.8 s and 3.7 s        |

- The memory makes the difference, not the disk. On Sail a copy of the disk alone was not faster than a new setup. We do not know why, and we did not try it with older snapshots or one copy at a time.
- So an adapter says what its snapshot keeps, and Udon measures each kind of start and uses the faster one. It does not trust the word "snapshot".
- Installing the tools took 23 of the 33 s, and the packages only 3 s. A good base image alone saves most of the time on a provider without memory.
- 4000 small files took 1.3 to 1.7 s as one archive. 400 files one by one took 11.5 s.
- Making the snapshot took 8 s with memory. It is a job for the background.

To test first:

1. Does an agent write a correct recipe for our own repositories without help, and how long does it take?
2. Do file watchers of dev servers notice the changes that the file sync writes, also after a start from memory?
3. Are the times the same for a provider with only disk snapshots? Vercel would be a good second one.

Docs that we read: https://docs.sailresearch.com/sailboxes-forking, https://docs.e2b.dev/sandbox/snapshots, https://www.daytona.io/docs/en/snapshots, https://modal.com/docs/guide/sandbox-snapshots,
https://vercel.com/docs/sandbox/concepts/snapshots, https://developers.cloudflare.com/sandbox/concepts/lifetime, https://docs.fly.io/sprites/concepts/checkpoints,
https://docs.runloop.ai/docs/devboxes/snapshots, https://docs.blaxel.ai/Sandboxes/Fork, https://namespace.so/docs/devbox/persistence,
https://cloud.morph.so/docs/examples/snapshot-build-caching, https://www.freestyle.sh/docs/vms/base-snapshots

Sources: https://boxes.dev/help/how-boxes-works, https://boxes.dev/help/local-agent-setup, https://boxes.dev/help/template-box-snapshots,
https://boxes.dev/help/lifecycle-and-maintenance, https://boxes.dev/help/environment-files, https://boxes.dev/help/preview-your-app,
https://docs.sailresearch.com/sailboxes-credentials

### Every provider we could add

The user asked on 2026-12-24 to list all sandboxes, here and on another computer. We add them one by one, each as an adapter in `providers/sandbox`.
All facts are from docs and lists, read on 2026-12-24 and 2026-12-25. Only Docker, Podman, Apple `container` and Sail were tried. A version is the newest one on npm on that day.

**On another computer, with an npm package**

| Provider       | Systems               | Package                         | Good to know                                                                                                                        |
| -------------- | --------------------- | ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Namespace      | Linux, macOS, Windows | `@namespacelabs/sdk` 1.7.0      | A Mac by the minute. Windows is early access                                                                                        |
| NoMac          | macOS                 | `@nomac/sdk` 1.5.0              | Made for agents. A fresh Mac with Xcode, by the minute                                                                              |
| Daytona        | Linux, macOS, Windows | `@daytona/sdk` 2.19.0           | A Mac is a whole reserved machine, paid per 24 hours. Closed source                                                                 |
| Modal          | Linux, Windows        | `modal` 0.12.1                  | Windows Server 2025 since 2026-12-14, beta, billed by the second. GPU                                                               |
| E2B            | Linux                 | `e2b` 2.68.0                    | Open source. Keeps the memory in a pause                                                                                            |
| Vercel         | Linux                 | `@vercel/sandbox` 5.4.1         | Bills only CPU that works. Keeps the disk by itself                                                                                 |
| Cloudflare     | Linux                 | `@cloudflare/sandbox` 1.0.3     | Needs a Worker in the account of the developer                                                                                      |
| Blaxel         | Linux                 | `@blaxel/core` 0.3.49           | Sleeps with its memory                                                                                                              |
| Fly Sprites    | Linux                 | `@fly/sprites` 0.3.0            | One lasting machine with 100 GB                                                                                                     |
| Freestyle      | Linux                 | `freestyle-sandboxes` 0.1.46    | Copies a running machine. The package names no license, so ask first                                                                |
| Tensorlake     | Linux                 | `tensorlake` 0.6.4              | Keeps the memory                                                                                                                    |
| Upstash Box    | Linux                 | `@upstash/box` 0.8.3            | A container, no own kernel. No own images yet                                                                                       |
| Northflank     | Linux                 | `@northflank/js-client` 0.13.1  | Also in the cloud account of the developer. GPU                                                                                     |
| Koyeb          | Linux                 | `@koyeb/sandbox-sdk` 1.2.0      | GPU. Nothing survives a stop                                                                                                        |
| Beam           | Linux                 | `@beamcloud/beam-js` 1.1.6      | Open source. GPU. No pause                                                                                                          |
| Deno           | Linux                 | `@deno/sandbox` 0.13.2          | Last release in March 2026                                                                                                          |
| Morph          | Linux                 | `morphcloud` 0.0.20             | Last release in October 2025                                                                                                        |
| Together (CSB) | Linux                 | `@codesandbox/sdk` 2.4.2        | The old CodeSandbox. Last release in December 2025                                                                                  |
| Orgo           | Linux, Windows, macOS | `orgo` 1.x                      | The SDK is only in version 1, version 2 is a command. Keeps the disk in a stop and the memory in a sleep. A Mac only while in stock |
| boat           | Linux                 | `@boatdev/sdk` 1.17.0           | A lasting Ubuntu machine. Streams output. Saved copies and forks                                                                    |
| InstaBox       | Linux                 | `@insforge/instabox-sdk` 0.11.0 | Firecracker, with Docker inside. A pause keeps the memory. Fixed size: 4 CPU, 8 GB                                                  |
| Superserve     | Linux                 | `@superserve/sdk` 0.15.0        | Firecracker. Saves memory and disk. Its secrets stay outside of the sandbox                                                         |
| Archil         | Linux                 | `disk` 1.22.0                   | Firecracker, on a lasting disk in S3. Pause and forks                                                                               |
| machine0       | Linux                 | `@machine0/sdk` 0.3.0           | A full machine at DigitalOcean, Ubuntu or NixOS. GPU. The SDK has no call for a command, so it needs SSH                            |
| Dedalus        | Linux                 | `dedalus` 0.8.0                 | Sleeps after 5 idle minutes and keeps only the disk. A command can be cancelled                                                     |
| Arker          | Linux                 | `@arker-ai/sdk` 1.4.1           | Copies disk and memory of a running machine. The developer chooses the cloud and the region                                         |
| Isorun         | Linux                 | `isorun` 1.0.3                  | Forks and sleeps with its memory. `exec` gives the output only at the end, and no new release since August 2026                     |
| Agent 37       | Linux                 | none, only HTTP                 | A container, or a full machine with `type: vm`. No package, so we would write the calls                                             |

- The last ten rows are from a list that the user sent on 2026-12-25: https://x.com/ZachKazanski/status/2136294426095898930. Its author plans a benchmark of all of them, so look at the result before we choose.
  The other ten names in it were here already: E2B, Daytona, Modal, Vercel, Cloudflare, Blaxel, Freestyle, Beam, Runloop and microsandbox.
- **NoMac** (the user added it on 2026-12-24) is the closest fit to the helper Mac in the next section. A Mac is ready in 30 to 60 seconds and is deleted when it stops. The SDK is MIT.
  - It stops by itself after 10 idle minutes, after 2 hours, or at a limit of $5. We can change all three.
  - Its docs say $1.20 an hour, and its home page says $0.90. The credit is paid before.
  - It keeps a drive of 20 GB between the Macs, for 30 days without use. Udon starts a Mac without it (`drive: none`), or says it in the question.
  - The Mac can get the secrets that the developer saved at NoMac. The adapter must keep them out, because the helper gets no secrets.
  - To check: a port forward, and commands with streamed output and cancel in the SDK.
- **Tuist** has Linux and macOS sandboxes with a command and an HTTP API. It was made for iOS work: it chooses the Xcode version and copies the project before a command.
- **Runloop** is winding down, so we do not build it.
- **Macs without a sandbox API of their own:** MacStadium Orka, Scaleway (at least 24 hours) and Mac computers of the developer over SSH. One SSH adapter could serve them, and every Linux server too.
- **Windows desktops:** AgentBay (Alibaba), and Orgo in the table.
- **Other Linux services, only names so far:** Docker Cloud Sandboxes, Depot, Railway, Fly Machines, exe.dev, OpenComputer, Tenki, Islo, HopX, InstaVM, Leap0, Runtime, Novita, Lightning AI, Prime, Unikraft Cloud, Control Plane, Baseten.
  From the answers under the list of 2026-12-25: Cathedral, CreateOS, Corevelos, CoreWeave Sandboxes, Hoody, Promigence, boxd, TestMu Embody (Linux, Macs and real phones).
- **Clouds:** AWS Lambda MicroVMs, AWS AgentCore, Azure Container Apps sessions, Google Agent Platform.
- Services that run only a browser or only a short piece of code do not fit. The agent needs a shell and files.

**On this computer**

| Tool             | Runs on               | Systems inside        | License         | Good to know                                                                       |
| ---------------- | --------------------- | --------------------- | --------------- | ---------------------------------------------------------------------------------- |
| microsandbox     | macOS, Linux, Windows | Linux                 | Apache-2.0      | npm package `microsandbox` 0.8.7. A small virtual machine for each one             |
| Docker Sandboxes | macOS, Linux, Windows | Linux                 | closed          | Command `sbx`. Needs a Docker login                                                |
| smolvm           | macOS, Linux, Windows | Linux                 | Apache-2.0      | Starts from a container image                                                      |
| Lima             | macOS, Linux, Windows | Linux                 | Apache-2.0      | A lasting machine, so it starts slower                                             |
| Tart             | macOS (Apple silicon) | macOS, Linux          | FSL-1.1         | Of OpenAI. FSL: free, but not for a competing service. The image of macOS is 25 GB |
| Lume             | macOS (Apple silicon) | macOS, Linux          | MIT             | A part of Cua                                                                      |
| Vitrine          | macOS (Apple silicon) | macOS, Linux, Windows | Apache-2.0      | Version 0.3. Windows runs through QEMU                                             |
| Windows Sandbox  | Windows, not Home     | Windows               | part of Windows | Empty after each close. Command `wsb`                                              |
| `srt`, nono      | macOS, Linux          | the same system       | Apache-2.0      | No machine, only rules for a process. No help for a Mac job on Linux               |

- Only names so far: BoxLite, Matchlock, Pullrun, Terrarium, Local SandBox, Brig, SmolVM (Celesto), Incus, Kata, OpenSandbox, NVIDIA OpenShell, Microsoft MXC, ClodPod.
- VMPal and Cua have their own section above.

**Order that we propose.** Each step brings something that the ones before it do not have:

1. **microsandbox**: a stronger wall on this computer, on all three systems, without Docker.
2. **Tart or Lume**: the first macOS sandbox. It is free and the files stay here.
3. **NoMac**: a Mac for a developer without one. Its list price is lower than the one of Namespace, and it brings Xcode and the simulators.
4. **Namespace**: Linux, macOS and Windows from one package. Its Windows is early access, so compare it with Modal first.
5. **SSH**: any computer of the developer.
6. **E2B or Vercel**: the ones that many developers have already.

Before each adapter: read its license, try it under Bun and in the compiled Udon, and check its price and its limits again.

Sources: https://agentsandboxes.org (126 sandboxes), https://github.com/restyler/awesome-sandbox, https://upstash.com/blog/ai-agent-sandbox-providers-compared-2026 (written by one of the providers),
https://namespace.so/docs/reference/typescript-sdk/devbox/manage, https://namespace.so/pricing, https://www.daytona.com/docs/sandboxes, https://www.daytona.com/docs/macos-sandboxes/reservations,
https://modal.com/docs/guide/sandbox-windows, https://nomac.app/docs, https://nomac.app/docs/session, https://nomac.app/platform/macos, https://tuist.dev/en/docs/guides/features/sandboxes, https://www.scaleway.com/en/developers/api/apple-silicon,
https://docs.docker.com/ai/sandboxes/install, https://github.com/openai/tart, https://github.com/trycua/cua, https://github.com/lima-vm/lima, https://github.com/cioufong/vitrine,
https://docs.orgo.ai/guides/instance-types, https://docs.boat.dev/sdks/typescript, https://instabox.sh/docs/reference/sdk, https://docs.superserve.ai/sdk-reference/sandbox, https://agentsandboxes.org/compare,
https://machine0.io/sdks, https://docs.dedaluslabs.ai/dcs/dm/dedalus-machines, https://arker.ai/docs, https://docs.isorun.ai/sdks/typescript, https://www.agent37.com/docs/agents-api/concepts

### A job that needs another system, proposed

The user asked on 2026-12-24 how the agent says that a job needs a Mac or Windows, also in the middle of a conversation. This is a proposal. Nothing is built.

**The main idea: the session stays, and a helper machine joins it.** The agent keeps working where it is. Only the commands that need the other system run on the helper.
Moving the whole session would cost the tools, the databases and the servers that run already, and a Mac by the minute would also wait while the model thinks.

**Who does what**

| Who           | Does                                                                      |
| ------------- | ------------------------------------------------------------------------- |
| The agent     | says what it needs and why. It never names a provider, a price or a place |
| Udon          | knows the places, the accounts and the prices, and picks the best one     |
| The developer | says yes or no                                                            |

**How it goes**

1. The agent calls the tool `request_machine` with the system (`macos`, `windows` or `linux`), a reason, the commands that it wants to run, and a version when one matters, for example of Xcode.
   Later the same tool can ask for a GPU, more memory or another processor.
2. Udon sorts the places that offer this system:
   1. a helper that this session has already. Udon then asks nothing.
   2. this computer, because it is free and the files stay here
   3. another place with an account
   4. another place without an account, with the sign-in as the next step
3. The question opens. The agent does not wait: it goes on with the work that needs no helper.
4. After the yes, the agent gives a command to the helper with `on: macos` in its normal command tool. Udon copies the changed files there before each command.
5. Files that the agent names come back: a screenshot, a log, a lockfile. Nothing else does. So the project has one truth, and there are no conflicts.
6. The helper ends 20 minutes after its last command, and with the session.

**The question**

```text
┌ The agent needs a Mac ──────────────────────────────────────┐
│                                                             │
│ Why                                                         │
│   The app target builds only with Xcode.                    │
│   It wants to run: xcodebuild test -scheme App              │
│                                                             │
│ Where                                                       │
│ › This Mac, in a virtual machine      free · 25 GB download │
│   NoMac                                  about $0.02 / min  │
│   Tuist                                       needs a login │
│   No Mac                    the agent says what it left out │
│                                                             │
│ The session stays in Docker. Only these commands go there.  │
│                                                             │
│ ctrl+r starts it   ↑ ↓ chooses   esc later                  │
└─────────────────────────────────────────────────────────────┘
```

- The first line is the recommendation of Udon. A line says its price and what leaves the computer. The numbers here are examples, and an adapter must give the real ones.
- `esc` closes the question, and the status line keeps `needs a Mac`. `/sandbox` opens it again. "No Mac" is an answer: the agent does not ask again for this system in this session.
- The yes counts for this project, this system and this place. Another place, or one that costs more, asks again.
- `udon run` cannot ask. It uses a place that the developer allowed before, or goes on without one and says so.
- The status line shows both places: `docker + macos`. `/sandbox` lists the helper, and `x` stops it.

**Udon also notices it early**

- Udon looks for signs when a session opens: `.xcodeproj`, `Package.swift` with an Apple platform, `Podfile`, a `.csproj` with a Windows target, `runs-on: macos` or `windows` in the CI workflow.
- A sign alone never asks and never starts a machine. Many jobs in an iOS project need no Mac. The agent only gets one line: this project has parts that need macOS, and here is how to ask.
- A command that fails because its system is wrong, such as `xcodebuild: command not found`, gets the same line in its output.

**The recipe remembers it**

```yaml
machines:
  macos: { xcode: 27.2, install: pod install, check: xcodebuild test -scheme App }
```

The agent writes this after the first helper worked. The next session then knows it from the start, and a teammate gets the same machine. It names the system, never the provider.

**When there is no place or the answer is no,** the agent does the rest and names what it could not check. It never says that such a part is tested. CI is the next chance: section "Checks and CI" sends a check for another system there.

**Rules**

- A place on another computer asks as Sail does today, because the files of the project go there.
- The helper gets no secret of the recipe. A signing key for Apple is a question of its own, later.
- Running directly on the Mac of the developer is faster, but it is no wall. Udon offers it only when no virtual machine is possible, and says so.

**How others do it**

- Amp keeps the thread on Linux and starts a Mac when the work needs one. It copies the changes before each command and deletes the Mac after 20 idle minutes. The developer is not asked, because Amp pays through its own credits. Our idea is closest to this one.
- Tuist gives the same to other agents, with a command, an MCP server and a plugin.
- Factory gives each machine a description, and the main agent reads it and picks one. We let Udon pick, because a model can be wrong about money.
- Devin, Warp and GitHub choose the system in a file before the work starts. That is our recipe, but it does not help in the middle of a conversation. Warp lets its main agent choose another machine for one task.

To test first:

1. Does the agent ask at the right time, and not too often? Try it with the fake provider and then with three real projects.
2. How long does a macOS machine need on this Mac, with Xcode in it? Xcode makes the download much larger.
3. How fast is the copy before each command in a large project?

What the code needs: `systems` in `SandboxProvider`, a price in its `check`, a second sandbox in a session, a sync that goes only one way, and the list in the question.

Sources: https://ampcode.com/docs/markdown/orbs/mac, https://tuist.dev/en/docs/guides/features/sandboxes, https://docs.warp.dev/factories/runners/, https://docs.factory.com/workstreams/machines,
https://docs.devin.ai/onboard-devin/environment/macos-support, https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/customize-the-agent-environment

### The `udon` skill, proposed

The user asked on 2026-12-24 for a skill that loads by itself, so that the agent knows how to use Udon. This is a proposal. Nothing is built.

- Udon ships the skill inside of its program. The agent always sees its name and one line, and reads the rest only when it needs it. A project does not have to add anything.
- It explains: where the session runs, what the recipe can do, how a server and its port reach the developer, how to ask for a helper machine, and what only the developer can do.
- **A skill gives knowledge, and a tool gives the ability.** The agent in a sandbox has no `udon` command, and it must not get one: a command in there could then open ports of this computer or move the session.
  So the agent gets small tools that ask, and Udon does the work outside after the yes: `request_machine`, `request_port` and `request_move`.
- The text of the skill must match the program. So a test starts each tool that the skill names.

### What hurts people with resume

A search on 2026-12-24, in the issues of Claude Code and Codex. What we do about it:

| Pain                                                                                                                                                                                                 | Udon                                                                                                                      |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| The list leaves sessions out, and people think that their work is deleted ([1](https://github.com/anthropics/claude-code/issues/26123), [2](https://github.com/anthropics/claude-code/issues/88055)) | The list shows all sessions of the folder and their number. It reads the conversations themselves, so no index can be old |
| The first message does not say what a session was about ([2](https://github.com/anthropics/claude-code/issues/88055), [3](https://github.com/openai/codex/issues/3856))                              | A preview of the end, and a search in all that was said                                                                   |
| An id works only in the folder where the session started ([4](https://github.com/anthropics/claude-code/issues/5768), [5](https://github.com/anthropics/claude-code/issues/68525))                   | It works from every folder                                                                                                |
| The list is slow, up to a minute ([6](https://github.com/openai/codex/issues/19483))                                                                                                                 | 0.1 s for 300 made-up sessions with 80 MB. Larger histories are not measured                                              |
| The agent forgets a part after resume ([7](https://github.com/openai/codex/issues/9198), [8](https://github.com/anthropics/claude-code/issues/22107))                                                | Pi keeps the conversation in one file. A long session that was made shorter is not tested yet                             |
| The first message after a long break costs a lot, because the cache of the model is gone ([9](https://github.com/anthropics/claude-code/issues/38029))                                               | Open. Proposed: say the size before the message, and offer to go on with a summary                                        |

Also open: closed sessions of all folders in one list, a name for a session, and a project folder that got another name.

### Work in the background

The user asked for this on 2026-12-24, as in the agent view of Claude Code. The first step is built, the rest is proposed.

Built:

- `packages/session-host` runs one session in a process of its own. The screen starts it with the hidden command `udon host <id>`, and it belongs to no terminal.
- They talk over a local socket in `~/.config/udon/run`, a folder that only the user can open. On Windows it is a named pipe, which is not tried yet.
  `capnweb` (Cloudflare, MIT, no dependencies) carries the calls in both directions. Our own part is the transport for a socket, because the package has none.
- Ctrl+C stops the work and ends the process, as before. `/background` leaves, and the agent finishes its turn and the messages that it has not read. A closed terminal does the same as `/background`.
- The screen waits at most one second for the end of a session. A sandbox can need longer to stop, and the process of the session does that alone.
  A session that opens in the meantime waits for the one that closes, so it still gets its folder.
- Ctrl+C also leaves at once while a session still opens, for example while a sandbox gets the files. The process of the session then closes the sandbox on its own.
- The process ends when no screen is there and nothing is left to do. `udon --resume` shows such a session as "works now", and opens it in the middle of its work.
- When the process breaks, the chat says so, and the next message opens the session again.
- Without a screen, a step in manual mode and the spending limit wait for the developer. The list shows "It asks: ..." under "Needs you". Ctrl+O opens the whole question, then Ctrl+R is yes and Esc is no. Opening the session shows it too.
  - Each question has a random id, so a late yes never allows another command.
  - While a session waits, another one gets its place, and its time does not count.
  - All other questions get a no: a new recipe, a secret, a remote place.
- Ctrl+S in the list stops the work of the chosen agent. Its session stays under "You stopped", and the next message goes on.
- At most three sessions work without a screen at the same time, over all projects. Another one waits before its next step, so no command stops in the middle. A session with a screen never waits.
  Each place is a lock file, so the system frees it when a process dies.
- A session that worked for 60 minutes without a screen stops. The list says "needs you", the chat says why, and the next message goes on. The time that it waits does not count.
- Both numbers are in `~/.config/udon/config.yaml`: `background: { at-once: 3, minutes: 60 }`. `packages/config` reads the file, and a mistake in it stops the start of a session with its name.
- `udon run` and `udon resume` keep the engine in their own process, because a script waits for the result.
- `udon agents` and `/agents` open the home of the agents, a screen of its own. The user asked for this on 2026-12-24, as in Claude Code. It opens also when there are none.
  The top says which model, place and folder a new agent gets, and how many agents are in each state. The list is in the middle, with the end of the chosen conversation next to it.
  - The box at the bottom starts a new session in the background, and the developer stays in the list. Enter in the empty box opens the chosen agent, and Esc goes to a chat.
  - The left arrow in the empty box of a chat opens the list, and the right arrow opens the chosen agent. The user asked for the left arrow on 2026-12-24.
    The session of that chat stands first, as "Open here". It keeps its screen, so its work goes on where it is, and Esc goes back to it.
  - Ctrl+X deletes the chosen session, here and in the list of `--resume`. It asks first and names what goes, and the second Ctrl+X is the yes. The user asked for this on 2026-12-25.
    Udon stops the work, and then the sandbox, the copy, the record of the files and the conversation go. When the sandbox does not go, for example without a network, the session stays, so nobody forgets a machine that costs money.
    The saved state of a project is not a part of a session, so it stays for its 30 days.
  - A new agent always starts in the folder where the developer started Udon, also after they opened an agent of another project. The user asked for this on 2026-12-25.
  - A session that starts from the list works in a copy of the project from its first step on, also in a sandbox. So nothing from this list writes to the folder of the developer before `/apply`.
  - The task does not get lost when the developer leaves at once: Udon first hands it over.
  - A mark turns in front of each agent that starts or works.
- The list shows what works without a screen, in all projects. The groups are: Needs you, Ready to look at, Works now, Waits for its turn. The list follows the work while it is open.
  - "Ready" means that the work ended and the developer has not opened the session since. "Needs you" means that Udon stopped it, that it failed, or that its process broke.
  - Enter opens the session in its own project. The session that was open goes on in the background.
  - A session that another screen shows is not in the list. A session on a server that lost its screen is there at once.
- `--resume` stays the list of all sessions of one folder. Each row says where the session works. The two lists have different questions: what was said here, and what runs now. The user agreed to this on 2026-12-24.
- One plain word that is no command, such as `udon agnets`, is a mistake and no message. `udon run agnets` sends it.
- A message on the command line uses the model that the developer chose on the screen, unless they name another one.

- Without a screen, a session does not work in the folder of the developer. The command that runs now ends there. Before the next step, Udon copies the project, and the work goes on in the copy.
  The copy has everything, also files that git ignores and installed packages. The session stays there when the developer comes back, and `/apply` brings its files. Commits do not come along yet.
  - What the agent started in the background stops with the move, for example a server.
  - When Udon cannot make the copy, the session stops and says why. It never goes on in the project.
  - The copy is no wall. A session without a sandbox can still write to any path on the computer, and Udon only tells the agent not to touch the project.
  - A session in a sandbox keeps its sandbox. The first one of a project that did not start from the list still sends each save to the folder of the developer, as "Where the files live" says. If that must stop too without a screen is an open question.

Not built: the question at Ctrl+C, and the line about the result.

What hurts people there, from the same search:

- Work that they stopped goes on and costs money, in one report for 21 hours ([1](https://github.com/anthropics/claude-code/issues/66339), [2](https://claudeissues.com/issue/75314-10-background-agent-tasks-stuck-running-for-34-hours-no-way-to-cancel-burned-1m)).
- An agent waits for an answer where nobody looks ([3](https://github.com/anthropics/claude-code/issues/96490)).
- An agent dies when the laptop sleeps, and it looks as if it had finished ([4](https://github.com/anthropics/claude-code/issues/63023)).
- A session does not open again, or opens empty ([5](https://github.com/anthropics/claude-code/issues/65216), [6](https://github.com/anthropics/claude-code/issues/72012)).
- With more than two or three agents, people lose track, and the review takes all their time ([7](https://news.ycombinator.com/item?id=45110075), [8](https://news.ycombinator.com/item?id=46993479)).
- Agents in one folder overwrite the work of each other ([9](https://news.ycombinator.com/item?id=46993479)).

The whole design:

- There is no second kind of thing. A session in the background is a session, with the same id, list and `--resume`.
- The list of the agents gets its groups from the state. A message typed there starts a new session in the background.
- `/background` lets the open session go on without the screen. The question at Ctrl+C offers the same.
- Each session has a process of its own, which does not belong to the terminal. The screen connects to it through the event stream. So the engine of "Where a session runs" is one process for each session, not one for all: when one breaks, the others go on.
- The process holds the lock of the session, and the system frees it when the process dies. So Udon never says "works" about a dead process. A session that ended without a result says "stopped in the middle", never "done".
- Stop ends the process, its commands and its sandbox work, and Udon says "stopped" only after it has looked. Nothing starts a stopped session again, except the developer.
- A question shows in the list and in each open Udon, and the developer answers it there. The computer also shows a message.
- A session in the background always works in its own copy, never in the folder of the developer. `/apply` brings the work.
- At most three work at the same time by default, and the others wait. A session that has worked for an hour without a new message stops and asks. Both numbers are in the config.
- A finished session says in one line what changed and if the checks passed. That is what makes the review short.

Order: first the process and the connection of the screen, then `/background` and the groups, then the messages of the computer.

### The decision list

The user approved this design on 2026-12-25. A decision is a choice that the agent made without the developer, when another way was possible and the choice changes the result.

What hurts people:

- 203 developers: 51% step in because the agent changed more than they asked for, and 41% saw work that was called done while parts were missing ([1](https://arxiv.org/abs/2611.10058)).
- 20,574 real sessions: 27% of the problems are a request that the agent read wrongly. In 44% of these it filled a gap in the request with a guess. 23% are a wrong report of the agent about its own work ([2](https://aclanthology.org/2026.emnlp-main.1011.pdf)).
- People approve 97% of the permission questions ([3](https://claude.com/resources/articles/auto-mode-default-in-claude-code)), so one more question to approve helps nobody. Manual mode asks such questions, and only a developer who chooses it gets them.
- When people refuse a step and write why, 88% of the texts that redirect the agent say something that they had not said before ([4](https://arxiv.org/html/2612.36092)).
- People want to take back one change and keep the later work ([5](https://github.com/openai/codex/issues/9203), [6](https://github.com/github/copilot-cli/issues/3640)).

What it shows:

- At the end of a turn, one card in the chat names the decisions. Nothing stops and nothing waits, so the light stays calm. The status line has the count. "Ask first" stays as it is.
- `/decisions` covers the chat. One long noodle holds the decisions. The chosen one opens as a fork: the way that the agent went is thick and bright, the other ways are thin.
  Under the fork: what the decision stands on, the changed files, and lines of the real change. People trust those lines more than an explanation.
- The order says what to read first. A word always says the same as the color:
  1. Red, "the agent did not say it": Udon found it in the changes, for example a skipped test.
  2. Amber, "a guess".
  3. Blue, "a file says it": Udon found the line in the file.
  4. Green, "the agent tried it": there is a result, for example of a test.
- Names, format and steps that follow from the request are not in the list. A list of everything is a list that nobody reads.
- It stays with the session, also after `--resume`.

What the developer can answer:

- `enter` on the way that the agent went keeps it. `enter` on another way changes to it.
- `w` writes another way in own words.
- `a` keeps only the green ones. Red and amber need a look, one at a time.

**Take one decision back.** Tried on 2026-12-25, first only with git:

- Udon keeps the files as a git tree before and after the change. `git merge-tree` then merges the way back into the files of now. It needs no merge code of our own, takes about 15 ms, and also handles new and deleted files.
- 250 real changes of Hono, a public project. A change is one commit, which is larger than most steps of an agent:

| Changes made after it | Taken back without a conflict |
| --------------------- | ----------------------------- |
| 1                     | 94%                           |
| 5                     | 90%                           |
| 20                    | 82%                           |
| 50                    | 73%                           |

- Without a conflict is not the same as right: 2 of 44 such results broke the types. Git does not see that a later file uses what went away. So the checks run after each one.
- A change to the same line or to the line next to it is a conflict, and so is later work in a file that the decision made. The files of the developer stay as they are until the agent has solved it in a copy.
- The agent hears what went away, else it builds on something that is not there. Udon names what it cannot take back, for example a command that changed a database.

**With a real agent.** Tried on 2026-12-25 with GPT-6.2 Sol and Claude Sonnet 5.6. Each did two small made-up projects, with three requests one after the other. The agent had a `decision` tool, and could give the ids of its decisions with each change. This is a small trial, and one person judged the results.

- Both models name their decisions well: 36 in 4 sessions, 1 to 5 for each request. They name all of them before the first change of a request, and none later. So a choice that comes up while they write stays unsaid.
- The steps are not small enough. Of 52 steps that changed files, 26 carried several decisions, 17 carried one and 9 named none. Only 6 of the 36 decisions had all of their steps for themselves. So git alone can seldom take a decision back.
- The agent can change one decision to another way, in a copy. It took 24 to 58 seconds, and 4 of 5 were right at the first try.
- The fifth also removed the way to get a deleted note back, which the developer had asked for. It removed the test too, so all tests passed. The agent had not seen the requests. With the requests in its task, 2 of 2 were right.
- What the agent says about its reasons is too kind. It said "a file says it" for 18 of 36, also for "import the same file twice and save everything twice", which no file says. It never said "tried".
- A second model finds real unsaid choices, for example a removed line in the README that told people to run the tests. GPT-6.2 Sol gave 8 and 9 for one session, mostly small things. Claude Sonnet 5.6 gave 2 and 4, and Claude Haiku 5.5 gave 1 and 1, both worth reading. One call for a session took 14 to 24 seconds.

What follows from it. The user approved these four rules on 2026-12-25:

- The agent changes a decision in a copy.
- The task for that change always has the requests of the developer and the other decisions. Udon shows each test that the change removes.
- A decision is green only when Udon has the result of a command that shows it. "A file says it" needs the file and the line, else it is a guess.
- A small model looks for unsaid choices at the end of a turn and gives at most three.

**How Udon does it.** In `packages/session/src`, the files with `decision` in their name and `unsaid.ts`:

- The agent names a decision with the tool `decision`. An edit can carry the ids of its decisions, and a command the ids of those that it shows to be right. Udon notes the command only when it ended well. A later change of the same decision takes the result back.
- A memory in the list takes neither changes nor results, also when the agent names its id. So the screen shows only what a yes saves.
- Udon only knows that the command ran and ended well. The agent says that it has to do with the decision. So green is no proof, and the list shows the command under each green decision.
- Udon sees a skipped or a removed test in the changes of the edit tools, by patterns for the usual test tools. It does not see what a command changes in a file.
- After a turn that changed files with the edit tools, a small model gets the messages of that turn. Each unsaid choice needs a line that is in the steps. The model gives each one a weight, and Udon leaves out the light ones: a trial by hand showed a header and the place of a log file as decisions. This costs one call.
- For a change, Udon copies the folder on the machine where the session works, so it is the same with and without a sandbox. A second agent with the same model works there. Then `git apply` brings all of its change or nothing. When the developer or an earlier change touched the same lines, nothing changes, and the list says so.
- The copy keeps the agent away from the files by its task, not by force. Without a sandbox, a command with the path of the project could still change it.
- One change runs at a time, and none starts while the main agent works. `s` stops it.
- The main agent hears with its next message which decision went another way, and in which files.
- In a fleet the lead names the decisions, see "The fleet as built".

Not there yet:

- The later work that builds on a decision.
- Unsaid choices of a session without a screen, because it closes at the end of its work.

Still to find out:

- How this works in a large project and in a long session.
- How many unsaid choices the second model misses.

### The road of the work

The user asked for this on 2026-12-25. The jobs of a flow have it, see "Flows". The steps inside one job or in a plain chat are not built. The developer sees the steps that the agent planned, as a timeline:

- What is done, what the agent does now, and what comes next.
- The steps can change while the agent works. The timeline then shows the new plan.

Proposed, not confirmed by the user:

- It looks like the decision list: one noodle, with the steps on it. Each decision hangs on the step where the agent made it.
- A short form stays in the chat while the agent works, for example "3 of 7" and the name of the step.
- As with decisions, a step is only green when a command shows it. Else it says that the agent calls it done.

### Side notes

The user asked for this on 2026-12-25: something like "You should know" of Claude Code. A side agent looks at the work and tells the developer one thing that they may have missed.

Side notes are not a part of the fleet, and they are no advisors. The user confirmed this on 2026-12-25:

- A side note is for the developer. It has no mandate and no tools, and the main agent does not hear of it.
- An advisor watches one part of what the developer cares about. Its findings go to the main agent, which acts on them.
- Each works without the other.

**How Claude Code does it.** From its [documentation](https://code.claude.com/docs/en/interactive-mode) and from people who [tried it](https://wmedia.es/en/tips/claude-code-you-should-know-side-agent). Its source is closed, and we did not take it apart:

- After each 6 steps of a turn, it sends the whole conversation and a question to the model of the session, without tools. The conversation comes from the prompt cache. Most of the time the answer is nothing.
- It shows one sentence above the message box. A second request writes the explanation when the developer asks for it.
- The main agent never sees a note, unless the developer sends it.
- After two notes that nobody answered, it skips the next 1, 2, 4 … 16 looks.

**How Udon does it.** Own code and an own prompt, in `packages/session/src/watcher.ts` and `side-note.ts`:

- It looks at the end of a turn with at least 3 steps, and after each 10 steps of a longer one. The end is the best moment, because only then is it clear what the agent did not say.
- The model of the session does it. In a trial on 4 sessions, Claude Haiku 5.5 took a test that the agent had corrected for a trick, and most notes of GPT-6 Luna were about rare cases. Claude Opus 5.6 and GPT-6.2 Sol found things worth knowing.
- Each note names the line of the work that shows it. Udon looks for that line in the steps, and drops the note when it is not there. The line only shows that the model read it. The note can still be wrong.
- The model also gives a weight, and Udon drops the low ones. Claude Opus 5.6 then gave a note after 1 of 6 turns. GPT-6.2 Sol gave one after each of 6.
- It gets the end of the work, at most 60,000 characters, and not the conversation itself. Then the call works in the same way with each provider, and cannot get into the conversation of the Claude bridge. It does not use the prompt cache, so one look costs up to about 20,000 tokens and takes 6 to 16 seconds.
- `ctrl+n`, a click or `/note` opens the note, at once, because the explanation is there already. Digits would take away the answer "1" to a question of the agent. `enter` puts the note into the message box, where the developer can add words.
- A note that the developer opened does not come again in this project, unless the model words it in another way. A note that nobody opened stays after a restart, and goes after two messages. Then Udon skips the next 1, 2, 4 … 16 looks.
- `side-notes: false` in `~/.config/udon/config.yaml` turns it off. `udon run` has no notes.

Not there yet:

- A session without a screen gets notes only while it works, because it closes at the end of its work.
- Notes and decisions in one list. A note of the kind `choice` is a decision that the agent did not say.

## Security audit

The user decided on 2026-12-22 that this layer is abstract, is a part of the code review, and sends its results to the main agent.
The details below are proposed, not confirmed by the user.

It audits the project that Udon works on: its code, dependencies, secrets and configuration. It does not control what an agent may do. The project and its sandbox own that.

- `security` is a provider kind. The contract:
  - In: a checkout at one commit, the changed files, the scope (`changes` or `full`), and the address of the running application when there is one.
  - Out: findings, and the parts that the provider could not check. A finding has a rule, a severity, a file and line, an explanation and evidence.
  - Each provider lists what it covers: code, dependencies, secrets, configuration, running application.
  - Use SARIF as the exchange format. Many scanners write it already.
- A project can use several providers at once. Udon joins equal findings.
- "No findings" and "not checked" are different results. A provider that fails or times out never counts as a pass.
- It runs in the code review stage, on the changed files. A scan of the whole project runs on request.
- The findings go to the main agent with the other review results. There is no separate security gate.
  - Sure that it is right: the main agent has it fixed, and the checks and the scan run again on the change.
  - Sure that it is wrong: the main agent drops it. The decision list shows it with the reason.
  - Not sure: the decision list shows it, and the developer decides.
- Scanners miss logic errors, such as a user who can read another user's data. The code review has a security reviewer for these. It tries to prove each finding in the sandbox.
- A provider says if it sends code to another company. The wizard shows this before the user picks it.

First providers: a local one that runs open-source scanners in the sandbox, so no code leaves it. Candidates: Opengrep or Semgrep for code, OSV-Scanner for dependencies, Gitleaks for secrets.
Check their licenses, and the licenses of their rule sets, before we ship them. A hosted provider comes second and proves that the contract is not shaped around local tools.

IronBee, read on 2026-12-22: mostly a quality product that reviews code and tries the running application. Security is one of its four parts: a scheduled scan of the default branch.
Its public pages do not describe an API or a findings format, so it is not a good first provider for this kind. It can fit the code review stage.
Source: https://ironbee.ai

## Checks and CI

### The check in a clean sandbox

Built on 2026-12-25. The agent can install a package or leave a file in its sandbox, and then the tests pass only there. So Udon checks the work in another place:

- After a turn that changed a file, Udon makes a new sandbox with the files of the session, runs the recipe, and then `check`. The agent never had this sandbox. The same happens after the agent changed a decision.
- It looks at the content of the files, so it also sees what a command changed. A turn without a change starts no check.
- It works in the background, and the developer can go on. A newer change stops the old check and starts another one.
- The evidence is the command, its exit code, the time, the place, the number of files and the output. Udon reads the exit code itself. What the agent says about its tests does not count.
- When a file changes later, the result stays and says that it is old.
- `/check` shows the evidence. `r` runs the check again, `s` stops it, and `enter` after a failure writes a message to the agent, which the developer can change and send.
- After a failure, the agent hears the result with the next message of the developer. It does not start to repair on its own, because that costs money and the developer may want something else.
- When Udon could not make the sandbox, the agent hears nothing, because it cannot repair that.
- The sandbox starts from the saved image of the project when all of its steps are still the same. A builder made that image, not the agent. When one step is different, the check starts from an empty sandbox.
- On another computer, for example Sail, the check costs money. So it runs there only with `/check`.
- Without a wall, without `check` in the recipe, or before the developer allowed the recipe, there is no check. `/check` then says why.
- A session without a screen waits for its check before it closes. `udon run` has no check.
- `check-after-turn: false` in `~/.config/udon/config.yaml` turns off the automatic one.
- The session keeps the last check, also after `--resume`.

**A pass says nothing about the tests that did not run.** The tests of Udon that need Docker do not run in a sandbox, because it has none. Test tools do not call that a failure. So Udon counts these tests in the output and shows the number next to the result.
It knows the words of the usual tools, for example `20 skip`. A tool with other words, or a test that says nothing, stays unseen. When a tool says several numbers, Udon shows the largest one.

Not there yet:

- The commit in the evidence. `udon proof` has it, see below.
- A file that the agent forgot to add to a commit does not count as missing, because the check gets the files as the sync sends them. A file that git ignores is not there, so the check finds work that needs it.

A check with tests that did not run is no proof for CI, see the next part.

### Do not run a passed check again

Built on 2026-12-27 as `udon proof`. The design was here before. The user has not confirmed the choices of the agent below.

```yaml
# .udon/environment.yaml
proof:
  checks:
    lint: bun run lint # the name of a job in CI, and the command that it runs
  accepts-old-base: false # the default
```

1. The work is finished and committed. `udon proof` asks the remote for the base branch. When that branch has commits that the work does not have, Udon stops and says how to bring them in.
2. Udon makes a clean checkout of the commit, and a new sandbox for each check. There it runs the recipe and then the command, and reads the exit code itself.
   A result that an agent reports is never proof. No tool of an agent writes one.
3. Udon keeps what it saw in its record: commit, base commit, command, place, exit code, number of tests that did not run, time and output. The same commit does not run a passed check again.
4. `udon proof --publish` writes a commit status `udon/<name>` for each check with a proof, with the program `gh`. So Udon needs no key of GitHub.
   The text of the status is `base:<commit> command:<SHA-256>`. The output and the command stay on the computer of the developer.
5. CI starts with one small job, `.github/actions/proof`. It needs only programs that each runner has, and gives the names of the jobs that CI can skip. Every other job runs.

**What makes a proof invalid.** CI looks at each point itself. When it cannot read something, everything runs:

| What                              | How CI sees it                                                                                                                                  |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| A new commit                      | A status belongs to one commit                                                                                                                  |
| A base branch that moved          | The status names another base, or the merge of GitHub has other files than the commit                                                           |
| Another definition of the check   | `.udon/environment.yaml` or `.github` is different in the pull request and its base. Or the status is for another command than the job runs now |
| A pull request from a fork        | The repository of its commit is another one                                                                                                     |
| A second run of the same workflow | Its number. So a person gets a full run when they start CI again                                                                                |
| A status of a workflow or an app  | GitHub names the writer and its type. Only a person counts                                                                                      |

`accepts-old-base: true` turns off only the point about the base branch.

Decisions of 2026-12-27, chosen by the agent. Where this file left something open, CI runs the check:

- **The checks for CI have names of their own.** `check` alone proves nothing, because Udon cannot know which job runs the same.
- **A commit status holds the proof, not a file or a git note.** GitHub knows who wrote a status, and only somebody who can write to the repository can. A file in the commit would change the commit.
  A signature with a key of the developer would need a list of keys, and would not stop a person who can also change the workflow.
- **Each check gets an empty sandbox.** The saved image of the project is faster, but the steps of another commit ran in it.
- **Uncommitted work does not matter.** The checkout has only the commit. Udon says that there is more in the folder. Before the recipe starts, Udon looks if the sandbox has exactly the files of the commit. When one is missing, there is no proof. So a project with submodules gets none.
- **Tests that did not run are no proof.** Udon looks for their number in the whole output.
- **No secret, no proof.** A test can leave itself out without its key and still pass.
- **A sandbox without a wall gives no proof.** A recipe that the developer did not allow does not run.
- **Udon does not merge the base branch itself,** because this can need a person.
- **Udon does not push the branch.** A push starts CI, and the status must be there before. GitHub takes no status for a commit that it does not have, so Udon first pushes the commit to `refs/udon/proof`, which starts no workflow. Then the developer pushes the branch.
- **A job that waits for the proof has `always()` in its condition.** Without it, GitHub skips the job when the small job fails, and a skipped job counts as passed.

**Who can cheat.** A person with write access can write a false status, and the pull request does not show it as a changed line. The small job names the person in its summary. The same person can also change the tests or the workflow, so this is fine for a team that trusts its members.
An agent without a sandbox has the rights of the developer, so it can do the same. In a sandbox it cannot, as long as it gets no token of GitHub that can write a status.
A stricter project needs a GitHub App as the only accepted source. That is a later step.

More to know:

- Skip a job with a job condition, never with a workflow path filter. GitHub counts a skipped job as success. A skipped workflow leaves its required checks pending and blocks the merge.
- A check that needs another system, such as macOS or Windows, always runs in CI. So does a deploy build. Do not put one into `proof`. The sandbox on a Mac is Linux on arm64, and most runners are x64.
- A push to the main branch has no proof, so everything runs there.
- `gh-signoff` (basecamp, MIT) writes a status too, read on 2026-12-27. It says that a person has signed off, and runs nothing itself. Udon uses the same call of `gh`.

Udon itself has a proof only for format, lint and types, because its tests need Docker. Tried on 2026-12-27 on a clone: 96 s from an empty sandbox, and 5 s of them for the checks. So the gain is small here. It is large for a project with slow tests that run in a sandbox.

Not there yet: a trial with a real repository on GitHub, the screen, and other hosts than GitHub.

### Run only what the change affects

Proposed, not confirmed by the user.

- Udon does not build its own dependency graph. It uses the tool that the project has:
  Turborepo `--affected`, Nx `affected`, `bun test --changed`, or the equal option of another test runner.
- The wizard detects the tool and writes the command into the config. The developer can change it.
- A project without such a tool runs the full check. Udon says so and can suggest a setup. It never guesses which tests to skip.
- During the work, agents run only the affected checks. Before the pull request, Udon runs the affected set once on the final commit.
- Selection can miss a hidden dependency. The config can ask for a full run on the main branch or on a schedule.
- A shared cache, such as Turborepo Remote Cache, already gives both results in a project that has one. Then Udon uses it.
  The agent's sandbox must not hold a key that can write to a cache that trusted builds read.

## Later, from the old plan

Not in the first version. Read `PROJECT.md` and `ROADMAP.md` in `~/Projects/udon-old` before you design one of these.

- A mobile app that continues a session in sync. The phone is one more screen on the event stream: it follows the work, answers questions and approvals, and sends messages.
  With the session on this computer, the phone works only while the computer is awake. A session on a server has no such limit.
  It speaks the protocol of "A session on a server" over SSH.
- Web and desktop apps, multiplayer, accounts, workspaces, projects, on-premises install.
- The company brain: the memory of the company, but fed from Slack, Notion, Linear and similar sources, with search by meaning.
- The same task on two models, side by side.
- A fork of a session from an earlier point.
- A live preview of the dev server.
- A fallback search provider.

The old plan differs in these points. This file wins for the first version:

| Topic             | Old plan                          | This version                                 |
| ----------------- | --------------------------------- | -------------------------------------------- |
| Screen            | Web and Tauri desktop             | TUI                                          |
| Harness           | Own core on the Vercel AI SDK     | Pi                                           |
| History and state | Cloud                             | Local disk                                   |
| Model choice      | AutoRouter that scores models     | Named models first, the auto router later    |
| Approval          | No diff approval, edits land live | Scope, design and merge approvals (proposed) |

## The fleet

The user confirmed this vision on 2026-12-25. It was called the room until 2026-12-27, when the user chose the name fleet. It is the center of Udon. How it works inside is still open, and small trials come first.

| Before                                          | With a fleet                                                      |
| ----------------------------------------------- | ----------------------------------------------------------------- |
| Jobs run in an order                            | All work at the same moment                                       |
| An agent ends, writes a report, hands over      | Each one sees the thoughts, messages and code of the others       |
| A branch or a copy for each agent, then a merge | One project, and no step that merges                              |
| The review comes at the end                     | The check happens while the code grows                            |
| A mistake goes back at the end                  | Somebody says it in seconds, and it is repaired at once           |
| The developer waits and approves                | The developer is there too: watches, writes, talks to one of them |

- Everything goes through one live stream. The agents that watch are its first part, and they are built.
- An agent hears what another one plans before the code is there, and fits its own part to it.
- A change of the developer reaches all agents, and nobody writes over it.
- The definition says who is in the fleet and what each one cares about. It says no order. An order or an approval is there only when the developer wants one, for example "ask me before a deploy".

```yaml
# Proposed. Not built.
team:
  backend:
    does: The API and the database.
  frontend:
    does: The screens.
  security:
    cares-about: Nobody sees the data of another user.
```

- `/flow` stays for work that needs an order, for example a plan with an approval. It gets no new abilities. When the fleet works, we look again if somebody still needs it. Its parts that can serve the fleet are the state on the disk, the approval and the verdict tool.

The purpose of the fleet, from the user on 2026-12-25. Each design for it must fit all four:

1. The context of a model stays small, because its responsibility is small.
2. The work is checked.
3. Expensive models decide.
4. Many cheap models do the labor at the same moment.

What follows from it, proposed:

- Not everybody reads everything. The whole stream is there for all, but each agent gets only what touches its part. If all read all, each context grows with the number of agents.
- An agent with a small part ends when the part is done, and its context goes away. The next part gets a new agent.
- The expensive model does not read the stream either. It gets short questions that need a decision, and it answers with a decision that the others can keep to.

Questions that the trials must answer:

- How does the project stay usable while many change it at the same moment?
- What does each one need to hear, so that nobody drowns in news?
- What does it cost, compared with one agent?

### First trials of the fleet

On 2026-12-25, with a Claude subscription and made-up projects. Small numbers, so they show a direction and no more.

Three Haiku agents in one folder, two runs each, with and without all news of all agents:

- The result was the same: each run stood still at the limit of 90 s with one test that failed. A change of the developer had broken an old test, and nobody could decide if the test or the code was right. The agents waited with `sleep`.
- All news for all did not help. The agents read 35% more in the first pair of runs and 5% less in the second.
- No change of the developer was lost.

A library of nine files, with 16 tests that no agent saw. Two runs each, and all passed all 16 tests:

| Who worked                                   | Time       | List price   | Largest context |
| -------------------------------------------- | ---------- | ------------ | --------------- |
| One Sonnet                                   | 65, 72 s   | $0.19, $0.19 | 27,000–29,000   |
| One Haiku                                    | 232, 270 s | $0.05, $0.04 | 72,000–75,000   |
| Fleet: Sonnet decides, six Haiku do the work | 116, 109 s | $0.13, $0.13 | 25,000–26,000   |

- The fleet cost a third less than one Sonnet, and took longer. It was more than two times as fast as one Haiku, with a third of its context.
- Sonnet was 65% to 73% of the price of the fleet, for one answer: the plan. It took 35 s in the first run, and nobody could work in that time.
- Five of the twelve workers waited for files of others with `sleep`, although the instruction forbids it. So Udon must own the waiting: an agent ends, and Udon starts it again when the file is there.
- No worker asked a question, because the request was very exact. This says nothing yet about vague work, a large repository, agents that check, or the news filter.

Then a larger job with open questions: a web server for shops on top of that library, with 27 tests that no agent saw. The first worker started before the plan was complete, Udon owned the waiting, two Haiku watched each worker, and two Haiku tried the finished application.

| Who worked                       | Time       | List price     | Largest context |
| -------------------------------- | ---------- | -------------- | --------------- |
| One Sonnet                       | 178, 139 s | $0.44, $0.37   | 48,000–55,000   |
| Fleet, first run                 | 593 s      | at least $0.62 | 112,000         |
| Fleet, second run, stopped by us | over 640 s | not measured   | not measured    |

- **The fleet lost.** It was more than three times as slow and more expensive, and not better: all four results pass the same 26 tests. The last test was wrong, because it expected that a coupon can start expired.
- The cheap models wrote 347,000 tokens for what Sonnet did with 28,000. That eats most of the lower price.
- The parts were done after 212 s in the first run, which is already later than one Sonnet with everything. The plan took 66 s of it, and most parts waited for the part "core".
- To try the application took 245 s in the first run. The repair after it had the largest context, so a small part alone does not keep a context small.
- The watchers were a third of the price, because each look sends its text without a cache. They gave 11 and 14 notes. Some were real, for example a test that was changed to hide a bug, and many were about small matters of style.
- `wait_for` worked: only one command in the first run tried to wait by itself.

So a job that fits into the context of one good model needs no team that builds it. The purpose of the fleet stays.

What was wrong in the method of these trials, not only in the result:

- The jobs were too small. One Sonnet never needed more than 55,000 tokens of context, so the first purpose of the fleet was never tested.
- The work was split by files, before anybody knew the project, and with a long plan at the start. So most parts waited for one part.
- Each worker read the same library and the same request again. In the first run of the web server there were 79 calls that read and 51 that wrote.
- Cheap models got work that still had decisions in it.
- The watchers looked at everything with a model, also when nothing was wrong.
- The deciding model was Sonnet, which is not the expensive one.

### What others measured

Read on 2026-12-25. Other models and other jobs, so these are reasons for a trial and no proof for Udon.

| Finding                                                                                                                                                                                          | Source                                                                                                                |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------- |
| Cheap workers help a strong lead when they look and report. When they write the code, the result is worse than the strong model alone, and it costs more                                         | [Teams of coding agents](https://arxiv.org/abs/2610.17471)                                                            |
| Reading, searching and running tests go to a small model, the main code stays with the strong one: the price falls to 38–57%, and as many jobs are solved. A long job took 38 minutes and not 25 | [Delegent](https://arxiv.org/html/2611.33098)                                                                         |
| On a very large job, cheap workers do write well, when the planner has made all design decisions before. A planner never writes, and a worker never plans                                        | [Cursor](https://cursor.com/blog/agent-swarm-model-economics)                                                         |
| Several agents that give knowledge and one that writes work today. Many that write at the same moment mostly do not                                                                              | [Cognition](https://cognition.com/blog/multi-agents-working)                                                          |
| Two agents in one folder solve more than one agent, but only when each sees what the other did. Overwritten work falls by about 47%. With five agents it rises again to four times that of two   | [PASC](https://drops.dagstuhl.de/storage/00lipics/lipics-vol394-esem2026/LIPIcs.ESEM.2026.18/LIPIcs.ESEM.2026.18.pdf) |
| Agents that hear news between two steps, without waiting for it, solve about 11 points more questions about a large repository                                                                   | [AgentRadio](https://arxiv.org/abs/2607.28430)                                                                        |
| A small trained model looks at each turn, and a stronger one only when it sees a problem. As good as a strong look at each turn, with 1.4 calls and not 4.8                                      | [Drift Monitor](https://arxiv.org/html/2612.06122)                                                                    |
| Without a check of the notes themselves, a critic loses half to two thirds of its use                                                                                                            | [Opera](https://arxiv.org/html/2609.33987v2)                                                                          |

### Trials with an expensive model

On 2026-12-25, in a copy of ESLint. Opus 5.6 is the expensive model and Haiku 5.5 the cheap one. No agent saw the tests that judged the result.

First a job with much to decide and little to write: two new methods, and seven rules that use them. The code of the product changed by about 130 lines. Two runs each, and all passed all hidden tests:

| Who worked                                       | Time       | List price   | Largest context of Opus |
| ------------------------------------------------ | ---------- | ------------ | ----------------------- |
| Opus alone                                       | 184, 230 s | $1.13, $1.20 | 124,000–125,000         |
| Opus with helpers that read and write            | 444, 551 s | $1.24, $1.40 | 90,000–107,000          |
| Opus only decides, helpers read, write and check | 858, 909 s | $1.25, $1.34 | 87,000–96,000           |

The fleet lost. Opus wrote the same amount in each mode, because it put the code into the jobs of the helpers. The checker of the first fleet run had an error, so its time and price are too high.

Then a job with much to write, the way the user described it: 24 rules lost their code and get it back from their documentation. Opus writes a short plan, one line for each rule and no code. A Haiku starts as soon as its line is there, writes the rule and its tests, and Udon runs the tests and the examples of the documentation without a model. Another Haiku checks each rule. The original code passes all 2,995 hidden tests, and empty rules pass 1,448:

| Who worked       | Time    | List price | Largest context of Opus | Hidden tests  | Rules without a failure |
| ---------------- | ------- | ---------- | ----------------------- | ------------- | ----------------------- |
| Opus alone       | 1,486 s | $4.33      | 287,000                 | 2,937 (98.1%) | 16 of 24                |
| Opus alone       | 1,489 s | $4.11      | 277,000                 | 2,933 (97.9%) | 16 of 24                |
| Team, first run  | 1,313 s | $2.96      | 38,000                  | 2,879 (96.1%) | 10 of 24                |
| Team, second run | 766 s   | $2.08      | 25,000                  | 2,869 (95.8%) | 12 of 24                |

- **The team won on three of the four purposes.** In the second run it took half of the time and half of the price, and Opus had less than a tenth of the context.
- **It is not yet as good.** About twice as many hidden tests fail as with Opus alone.
- The second run was faster because 16 parts and not 12 worked at the same moment, and because the checker wrote its cases while the writer wrote the code.
- **The cheap checker did not help.** In the second run it was 18% of the price, and the result was worse after its notes: 2,892 tests passed before them and 2,869 after. The writer believed notes that were wrong.
- This job splits by itself into parts that do not need each other, so it is the best case for a team.

**Who checks.** One run each, on the same 24 rules. In the first row Opus reads the notes of the Haiku checker and decides which of them the writer gets. The other two rows start from the result of the first, with a stronger model that reviews each rule in its own small context:

| Checker                        | Price of the check | Hidden tests before and after | Rules that it called good |
| ------------------------------ | ------------------ | ----------------------------- | ------------------------- |
| Haiku, Opus judges its notes   | $0.39 and Opus     | 2,872 → 2,874                 | 21 of 24                  |
| Sonnet 5.6, then Haiku repairs | $2.86              | 2,874 → 2,890                 | 5 of 24                   |
| Opus 5.6, then Haiku repairs   | $5.47              | 2,874 → 2,908                 | 6 of 24                   |

- **With the filter the check does no harm**, but Haiku sees few mistakes: 16 of the 24 rules had one. That whole run took 718 s and $2.13.
- **A strong model for each part sees more and costs too much.** With Opus as the checker, the team costs more than Opus alone and is still not as good.

**Parts that need each other.** The inner parts of the linter were gone: code paths, tokens, reports, fixes, disable comments and the walk through the tree, about 6,600 lines. Nothing runs before all of them are there. Opus wrote the interfaces into the contract, 14 Haiku agents wrote the parts, and a writer with an open question stopped and asked Opus. One run each:

| Who worked | Time    | List price | Largest context of Opus | Tests of all rules | Hidden, public behaviour | Hidden, inner files |
| ---------- | ------- | ---------- | ----------------------- | ------------------ | ------------------------ | ------------------- |
| Opus alone | 1,455 s | $4.96      | 321,000                 | all 34,819         | 1,654 of 1,665           | 262 of 272          |
| Team       | 888 s   | $3.73      | 219,000                 | all 34,819         | 1,653 of 1,665           | 245 of 272          |

- **The team was as good in public behaviour**, in 61% of the time and for 75% of the price. In the inner files it was weaker, most of all in the disable comments.
- **The parts fitted almost at once**: 47 of 34,819 tests failed when they came together. Opus found the causes, and the writers repaired them in two rounds.
- **The cheap checker with the filter paid for itself here.** It found a mistake that the tests of the rules did not see, and the public tests went from 1,257 to 1,653 after the repairs.
- **The plan is the expensive part.** It took 417 s, almost half of the time, and Opus was 83% of the price, because it read all files that use the parts. Its context is not small yet.
- ESLint is public, so the models can know its code by heart. This is true for both sides.

### Udon against Claude Code

On 2026-12-26, on made-up applications that are built from an empty project. Hidden checks judge the behaviour, and reviewers who do not know whose code it is judge the quality. Claude Code 2.1.355, and each row is one run.

With the same models, so Opus 5.6 leads and Haiku 5.5 writes. Claude Code got one more sentence that asks for this:

| Work                            | Who         | Time  | Largest context of Opus | List price | Hidden checks |
| ------------------------------- | ----------- | ----- | ----------------------- | ---------- | ------------- |
| Accounts in the command line    | Claude Code | 579 s | 149,000                 | $3.02      | 93 of 94      |
|                                 | Udon        | 477 s | 97,000                  | $2.99–3.89 | 94 of 94      |
| Tickets of a theatre, not tuned | Claude Code | 822 s | 155,000                 | $3.50      | 186 of 186    |
|                                 | Udon        | 572 s | 95,000                  | $3.56–4.70 | 186 of 186    |

- **Udon was faster and its context smaller, in both.** The computer had other work, most of all in the run of 822 s, so the difference in time is not exact.
- **The quality is about equal.** For the accounts both reviewers chose Udon, with 66% and 58% confidence, but they read an earlier version that took 680 s. For the tickets one chose Claude Code with 62%, and one Udon with 55%.
- **Udon is weaker in tests** and not cheaper. The tests now have more and smaller parts. That change has no review yet.

Without that sentence Claude Code let Opus write everything. On three works it then took 468 to 589 s and Udon 386 to 506 s, and all blind reviews preferred the code of Opus, with 68% to 80%. So Haiku with checks comes near to Opus, and does not reach it.

What made the fleet better:

- Two strong readers look at all code once, when it is ready, and a third one at the tests. One note can go to several writers.
- A writer that does not agree with a note asks the lead.
- Findings that come after the end of the lead do not open another round, unless a strong reader made them.
- The lead writes the checks after the parts, because no writer waits for them, and tries the finished work in one step.

The user decided on 2026-12-26 that this is good enough, and that the other work goes on.

### The design of the fleet

The way of the work is from the user (2026-12-25): a strong model plans, and many light models each write a part at the same moment. The rest is proposed.

- **The expensive model plans and decides.** It writes what all parts share, and for each part the traps and the decisions. It writes no code into the plan.
- **A part starts when its line of the plan is there.** Nobody waits for the end of the plan. As many parts work at the same moment as the computer can carry.
- **The contract holds the interfaces.** A writer cannot see the parts of the others, so an interface that is not in the contract does not fit.
- **A cheap model writes one part**, with its tests. If it finds an open question, it stops and asks the expensive model.
- **When the parts come together, the expensive model finds the cause of a failure and the writer repairs it.** The writer still has its context.
- **Free checks come first**: types, lint, tests, examples. They cost nothing and are never wrong about what they saw.
- **A note of a cheap checker never goes straight to the writer.** The expensive model reads it first and decides. The notes are short, so its context stays small. A stronger checker is a choice for a part with a high risk, not the rule.
- **The checker works at the same moment as the writer**, and prepares its cases from the request and not from the code.
- **News reaches an agent between two of its steps**, and only when it touches the files or the decision that the agent works with.
- **A job with little to write stays with one agent.** There the team only costs more.

Cheap models read the repository for the plan and give back short findings. "A small context" has the trial.

### The fleet as built

Built on 2026-12-26, in two steps: first the lead and the writers, then the checks. `/fleet <request>` starts it. Since 2026-12-27 the agent of the chat can start it too.

**The agent decides when work is large enough.** The user asked for this on 2026-12-27, with the choice as a step of its own in the wizard, because it is a decision about how Udon works and no small question:

| `start-fleet` in the personal file | What happens with large work                                       |
| ---------------------------------- | ------------------------------------------------------------------ |
| `auto`, the usual one              | The agent starts a fleet by itself                                 |
| `ask`                              | The agent asks in the chat, and starts one only after your message |
| `none`                             | Only `/fleet` starts one, and the agent does not have the tool     |

- The agent of the chat has the tool `start_fleet`. Its description says when: about 500 lines or more of new code, at least four parts with files of their own, and parts that do not wait for each other. In doubt the agent works alone. So no other model has to judge each message.
- The fleet starts after the turn of the agent. The writers get the words of the developer, and below them only the decisions from before that the agent adds.
- With `ask`, the tool refuses until the developer has written a message after the question. Udon does not judge if that message was a yes: the agent does. When nobody is there, as in `udon run` without a terminal, the agent works alone.
- A step of a flow, a fleet that runs and a writer cannot start a fleet.
- Tried on 2026-12-27 with Opus 5.6, one run each: the repair of one line and a small command line tool stayed with one agent. For a library application with loans, reservations and roles, `start_fleet` was the first call. The limits are a first guess and not measured.

- **The agent of the chat leads.** It keeps its model and its context. It answers with `## Contract`, `## Part: name`, `## Decision: title` and later `## To: name`, and Udon reads this while it grows. A writer starts as soon as the next heading is there.
- **Code and tests are different parts.** The tests are written from the request at the same moment, and the lead runs them once at the end. Before, each writer wrote and ran its own tests, and 11 writers that emptied the same database at the same moment looked for mistakes that were not theirs. That took longer than the code. A test by somebody who does not see the code also cannot be bent to fit it.
- **The lead thinks little in a fleet** (`low`), because all wait for it. The call that reads the whole work thinks more. After the fleet, the level of the developer is back.
- **The small model of the same provider writes**, the one that `findSmallModel` gives. At most 12 writers work at the same moment (`p-limit`), and the others wait for a place.
- **A part names its files.** `edit` and `write` of a writer refuse the files of another part. A shell command can still change them.
- **A writer that is stuck stops with `QUESTION:`.** The lead hears it at once, while the others go on. The answer goes to the same writer, which still knows its part.
- **When all are ready, the lead runs the checks.** It repairs a few lines itself, because an order and its answer cost more than that. A larger repair goes to the writer with the cause, at most 5 times. After that the lead repairs the rest itself.
- **The plan is short.** Each writer gets the words of the developer too, so the plan holds only what the request leaves open and two parts must know the same way.
- **A request that is too small gets no parts.** The lead does it alone.
- **The decisions of a fleet are in the list too.** Added on 2026-12-27. Before, the list stayed empty after a fleet: nothing told the lead to name its choices in the plan, and the writers had no way to name one. That was a gap and not a choice. A real fleet had invented all prices, opening hours and coupons.
  - The lead ends its plan with a `## Decision: title` for each choice that the request leaves open, at most six, with the other ways and the files. It does the same when it answers a question of a writer. This is text of an answer that the lead gives anyway, so it costs no other call, and the writers work already.
  - A writer has no tool for decisions. It names at most two choices at its end, in lines with `CHOSE:`. They stay in its report when it repairs something later. The lead reads them with the reports and writes a decision for the important ones, so a small choice of a cheap model does not reach the list, and one that several writers met is there once.
  - The same title is the same decision. When the way is another one, the last word counts, but an answer of the developer stays. This holds only between decisions that a fleet named in this way. One with the title of a memory that waits for a yes, of something that Udon found, or of a decision from the tool stands next to it and changes nothing there.
  - Each of them is a guess, also when an agent says that the developer wanted it.
  - It can be changed when the fleet has ended, as any other decision.
- **A stop keeps the writers.** The next message goes to the lead, and it calls those that it needs. After the end, the writers are gone.

Tried on 2026-12-26 with Sonnet 5.6 as the lead and Haiku 5.5 as the writers: a small command line tool in 5 parts. All 5 worked at the same moment, the work was ready after 55 s, and its 31 tests passed. This is one trial, so it says nothing about the quality in general.

#### The screen

What developers say about many agents at once:

- They do not know which agent works on what, which one waits and which one is ready, and they become the scheduler ([1](https://news.ycombinator.com/item?id=47268777), [2](https://dev.to/kikakkz/i-ran-10-ai-coding-agents-in-parallel-then-i-built-a-tool-to-manage-them-5f5g)).
- An agent is a black box. Nothing says that it is stuck, and nobody can stop one without the others ([3](https://github.com/anthropics/claude-code/issues/46076)).
- The output of all of them runs into the chat. They want one stable row for each agent, with its time and its tokens ([4](https://github.com/anthropics/claude-code/issues/24537)).
- They want the last lines live, and the call that runs now ([5](https://github.com/anthropics/claude-code/issues/8061), [6](https://github.com/anthropics/claude-code/issues/48246)).

So the fleet has a view of its own. It opens when the fleet starts, Esc goes to the chat, and `/fleet` comes back.

- **Each agent hangs on a noodle out of the bowl.** The noodle waves as fast as its agent writes, and it is flat when nothing comes. So one look shows who is stuck, and no spinner says that somebody works when nobody does.
- **A row never moves.** It has a sign, what the agent does now, its time and its tokens. After 20 s without a word it says for how long the agent is quiet.
- **The right side shows one agent live**, with the code while the model writes it. It follows the work until the developer chooses an agent.
- **On a narrow screen, the live part is under the list.** Below 20 rows only the list fits.
- **The right side shows the thoughts too**, apart from what the agent says and writes. A model that gives no thoughts has none there. The view of the lead shows none yet.
- **The box at the bottom talks to the lead, or to the agent that the developer chose** with the arrows or the mouse. The box says who gets the message. The view goes to the one that gets it, and shows the message there at once, with `not read yet` until it is read. An agent that works reads it after its next step, and one with a question goes on with the answer. The lead hears it with its next news, because another part can need it too. Ctrl+X stops the chosen writer, and Ctrl+C stops all.
- **The chat has one card for the fleet**, and nothing else of the writers. The plan stands there as the answer of the lead.

Known limits:

- The conversations of the writers are only in memory. After a restart, or when the session moves to another place, the lead goes on alone.
- A check sees what a writer thinks, says and does, and the finished files of the part. It does not see the results of the tools, and it reads the files only once.
- A decision of a fleet shows its files, but no lines of the change, and it does not turn green. Udon also does not look for unsaid choices or skipped tests in the work of the writers.
- A finding does not wake the lead. It reads all of them when a writer asks or when all are ready, so a writer can go on with a mistake until then.
- At the end, the fleet waits at most 10 s for the checks. What they find after that is lost, and nothing says so yet.
- The writers are always of the provider of the lead. A model for the writers comes with the session definition.

### Who splits and who checks

Decided by the user on 2026-12-26:

- Each checking agent has one small responsibility of its own.
- The developer decides how the work is split and what is checked. The config file of the project holds it.
- Nobody has to write that file by hand. A skill lets the developer talk with an agent, which writes the file.
- There is also `auto`: the lead decides itself. Both ways exist together.

Built on 2026-12-26:

```yaml
# .udon/config.yaml
fleet:
  split: >
    Each route of the API is one part. The schema of the database is one part.
    Tests are in the part of the code that they test.
  checks:
    tenant: Nobody sees the data of another customer.
    contract:
      look-for: Each file fits the interfaces of the plan.
      model: careful
  auto: false
```

- `split` is a rule for the lead. Each entry of `checks` is one checking agent. A check without a `model` uses the small model of the session.
- What the file says counts. The lead cannot remove or change a check of the file, and it says only which parts such a check reads. With `auto`, which is on when the file does not say otherwise, it adds at most 4 checks of its own for this request.
- Without the file, the lead chooses how to split and what to check. It writes `## Check: name` into the plan, with the parts and what to look for.
- Udon asks before it uses the rules of a file, and again when the file changes. Without a yes, the lead decides alone, and the chat says so.
- A yes is for the whole file. So the question names all that the file can start: agents that watch, jobs that work, and the rules of a fleet.

How a finding goes:

1. A check reads its parts while they are written. One check and one part are one reader, so 4 checks that read 8 parts are 32 readers. That is why the plan says which check reads what. A reader waits 45 s between two looks, and at most 6 questions go at the same moment. Without that, one fleet asked 669 questions, each one a process of its own, and the computer had no time for the writers.
2. When a part is ready, each of its checks reads the finished files once, with the request and the plan. It thinks first, and reports only what it can prove from the lines.
3. When all code is there, the model of the lead reads all of it once, in a call of its own with only the request, the contract and the files without the tests. Two read at the same moment, one for the rules and the places where the parts meet, and one only for what a person sees. A third one reads the tests as soon as they are there, against the request: a rule that no test touches, and a test that also passes when the rule is broken. A note names each part that has to change something, because a writer cannot touch the files of another. A writer that does not agree with a note asks the lead, and never leaves it out alone: in one trial both readers found a mistake, the cheap writer said no, and it stayed. How all screens behave the same way, the lead decides in the contract. The tests are still written then, so it costs little time. It is as strong as the lead, so its findings go straight to the writers, which repair them at the same moment. The lead then only builds, runs and looks. Before, the lead read and repaired all of it alone, one thing after the other, and that took as long as the whole writing. A blind review showed why somebody must read the whole: each part was right for itself, and the mistakes were between them and on the screen. A project that wants no own checks does not get it.
   The ready checks of the project, `use: code-review` and `use: security-audit`, read the code at the same moment, see "Ready checks".
4. A check never talks to a writer and never stops one. Its finding waits for the lead, which reads all of them when a writer asks or when all are ready.
5. The lead answers with `## To: name` and `Findings: 1, 3`. Udon gives the text of these to the writer, which reads it after its next step. Everything else is dropped.
6. The fleet is not ready while a finding waits for the lead. What a cheap check finds after the last look of the lead is dropped: it opened one more turn of 50 s for small things.
7. A check whose model gives no answer says so in its row, and the lead hears that its silence proves nothing. It gets one more try at the end, and when that works, nothing is left out and the row says nothing. What the checks and the watchers use is in the usage of the session. The same counts for a check that reads no part, because the lead wrote a wrong name. The lead can repair the name, and the check then reads what is written already.

The checks have rows under the writers. A row says how many findings wait, went to a writer or were dropped. The live side shows each finding with the decision of the lead.

`/fleet setup` is the skill that writes the file:

- The agent of the chat looks at the project, proposes a split and 2 to 5 checks, and asks at most 3 questions. Its instructions come with this message, so they cost nothing in other sessions. Only the tool `save_fleet_rules` is always there.
- The agent never writes the file. Udon checks the rules, shows the developer the file and what changes in it, and writes it after a yes. This works from a sandbox and a copy too, because Udon writes into the project itself.
- Only the `fleet` part changes. The rest stays as it is, letter by letter. Comments inside of the old `fleet` part are lost.
- The yes counts for the next fleet too. It does not count for jobs in the same file that nobody has allowed yet.
- The `yaml` package (ISC) finds where the `fleet` part stands. Bun reads YAML, but it does not tell places.

When a check of `auto` was useful, Udon asks by itself whether it goes into the file (built on 2026-12-27):

- Useful means that the lead gave a finding of it to a writer. Udon asks about one check for each fleet, the one that helped most, and only after the work is ready.
- The question shows what the check looks for, what it found, and what changes in the file. The rest of the `fleet` part stays, with its comments.
- After a no, Udon does not ask about a check with this name again in this project. The next message takes an open question back, and that is no no. Without a screen, nobody is asked.
- The lead writes a check for one request, so it does not always fit the whole project. That is why the developer decides, and not the lead.

Tried only with the fake model until now. How good the findings of a cheap model are, and how often the lead drops them, is not known.

### A small context

The user wants this as its own piece of work, with a look at the plugins of Pi first (2026-12-25). The fleet is the first half: a small part needs little context. The second half is what stays in the context of one agent.

**What fills a context.** Measured on the session of the demo: it starts with 14,000 tokens and ends with 107,000. Half of the text is output of commands, and most of that is source that the agent wanted to read. Udon already cuts each output at 12,000 characters. A smaller limit would only make the agent read the same file again, so it stays.

**The old part of a long conversation is cut with `pi-tuck` (MIT).** Decided by the user on 2026-12-26. It needs no model, so a cut takes a tenth of a second. What was said stays, old results go, and the agent looks them up with the tool `tuck_recall`.

- A patch stops `pi-tuck` from reading files of this computer. After a cut it put changed files back into the conversation, and in a sandbox the same path is another file. Make the patch again after each update.
- Udon takes only the cut of `pi-tuck`. Its footer, its `bash` tool and its check of the model settings stay out.
- `pi-claude-bridge` refuses a tool whose input does not say that it is an object. `tuck_recall` leaves that out, so Udon adds it.
- No request gets larger than 300,000 tokens, also when the model could read more. The first limit was 150,000, and it cut in the middle of the work: after the cut, Opus read 53 files again in one trial and 35 in another.
- After a break of an hour the provider reads all of it again anyway. So Udon cuts at the next message when the conversation has more than 60,000 tokens. These numbers are a first guess.
- The chat says when a cut happens. The developer still sees the whole conversation.

The same conversation, then ten questions about its older part and a small change, with Haiku. One run each:

| Way                         | Context after the cut | Time of the cut | Right answers |
| --------------------------- | --------------------- | --------------- | ------------- |
| No cut                      | 102,000               |                 | 10            |
| Pi's own summary by a model | 45,000                | 21 s            | 6 to 7        |
| `pi-tuck`                   | 62,000                | 0.1 s           | 10            |

All three made the small change, and its tests passed. The summary of the model lost two things that the developer had said.

**Cheap agents read the repository for the lead.** The tool `look` takes up to 6 questions. Each one gets a small model of its own, which reads the files and gives back a short answer with the file, the line and the lines of code that matter. All work at the same moment, and none of them gets the tools that write.

A reader has one tool, `search`. It finds text, lists files and shows lines, for many things in one call, and only in the folder of the project. A reader has no shell, so a text in a file cannot make it run a command. Its answer reaches the lead as information, never as an instruction.

Opus planned the same change of Udon four times. One run each:

| Way                                     | Context of Opus     | Time  |
| --------------------------------------- | ------------------- | ----- |
| No `look`                               | 128,000 after a cut | 155 s |
| `look` is there, and Opus decides       | 113,000             | 141 s |
| Only `look`, no file of code            | 44,000              | 177 s |
| No `look`, outputs of 30,000 characters | 142,000 after a cut | 141 s |

- Opus does not trust the answers by itself. It asks once and then reads the files anyway. Only a clear rule makes the context small.
- The plan with only `look` was as exact as the others, by one reading.
- So the lead of a fleet gets this rule when the project has more than about ten files of code. The writers read the files that they change. An agent that works alone has the tool too, but no rule, because it has to read what it changes.
- Four real fleets planned the same change, two with this rule and two without. With it, the first writer started after 127 s and 129 s, with a context of 33,000 and 54,000. Without it, one fleet used `look` by its own choice and started after 125 s with 61,000. The other read the files itself: it had 143,000 and no plan after 330 s. So the rule does not slow a fleet down. Two rounds of `look` took about 45 s each.
- With `search` in place of a shell, and with the list of files in the question, the slowest of six readers took 16 s and 18 s, and 28 s before. Two fleets had rounds of 26 s to 31 s, and the first writer started after 120 s and 126 s. That is almost no gain for the fleet.
- In the second round, the lead mostly asked for exact lines of files that it knew by name. Now it reads them itself with `search`, at most 24,000 characters at once, and calls `look` only one time. Under the same heavy load, the first writer started after 99 s and 108 s, and after 140 s and 155 s with two rounds. The context of the lead was 46,000 and 52,000.
- What is left: about 25 s for the readers, and 43 s to 53 s in which Opus thinks before it writes, already at the lowest level. The contract itself takes 5 s to 8 s to write.
- Larger outputs did not help, so the limit of 12,000 characters stays.

## The session definition

The user asked for this on 2026-12-25. Agents that watch, models with accounts, and flows are built. See each part below.

Decided by the user:

- A file in the project defines how a session works, as a workflow file does for GitHub Actions. Code review is one job in it, never a separate command.
- Some agents develop and others check, each with its own field. The checking agents follow the work as a stream and react very fast.
- They follow everything that an agent does: its thoughts, its messages, its tool calls and its file changes.
- The developer gives a model any name, and says what comes next when it fails.
- A developer can have several Claude subscriptions. When one reaches its limit, the next one goes on.
- An auto router comes later.

The rest of this section is proposed.

```yaml
models:
  master:
    use: [claude/opus, openai/gpt, fireworks/kimi]
    fallback-on: [limit, outage]
  quick-eye:
    use: [claude/haiku, fireworks/glm-flash]

jobs:
  plan:
    agent: planner
    model: master
  scope:
    needs: plan
    approval: true
  backend:
    needs: scope
    agent: backend-dev
    model: master
  security:
    agent: security-expert
    model: quick-eye
    watch: backend
    on: [thinking, message, tool-call, file-changed]
    can: [note, stop]
  review:
    needs: backend
    agent: reviewer
    model: master
```

- `needs` gives the order. Jobs that do not need each other can run at the same time.
- `watch` starts a job together with another one, and ends with it. This is the difference from GitHub Actions, where a job waits for the end of another one.
- Udon owns the order and the approvals, not an agent. The state is on the disk, so a session goes on after a restart.
- Without this file, a session is a plain chat, as today. A small question or fix does not enter the workflow.
- A definition from an unknown repository needs an approval first, because it can run commands and spend money.

### Ready checks

Built on 2026-12-27. A project does not have to write how a review works:

```yaml
jobs:
  build:
  review:
    use: code-review
  audit:
    use: security-audit
    do: Every customer is a tenant. Nobody sees the data of another one.
```

- `use` gives a job the instructions that come with Udon. `do` adds words of the project, and they win.
- Such a check comes after all jobs without `use`, and sends the work back to the one of them that runs last. `needs` and `sends-back` change that.
- The review follows the rubric of `pi-review` (MIT), the review of the team behind Pi, which comes from Codex (Apache-2.0). The audit follows `claude-code-security-review` of Anthropic (MIT). We changed both texts: shorter, and with the verdict of Udon in place of their output. `packages/config/src/ready-licenses.md` has the notices.
- They work in a fleet too. The user asked for this on 2026-12-27, because the agent now starts fleets by itself. Each one reads all the code once, when the last part is written, and its notes go straight to the writers under the name of the job.
  - It has no tools there, so it cannot run anything or look up the callers. It gets the files as they are, and leaves out what it cannot prove from them.
  - `do` and `model` count as in a flow. Without a model, it is the one of the lead. When it gives no answer, the lead has to tell the developer that nobody did the check.
  - They also run with one part, and with `auto: false`, because the project asks for them itself.
  - Udon asks for a yes before the first fleet, like for the rules of a fleet.
  - They do not run when the agent works alone, also when it got `/fleet` and found the work too small.
  - Tried on the same day with Haiku 5.5 on one request with five small files. The fleet took 91 s. Only these two found that anybody could share and delete the notes of others. The reader of the whole did not. They repeated two findings that it had too. This is one trial.
- `pi-review` itself does not fit: it is a command with a screen and a branch of the conversation of its own, and it knows no jobs.
- A false finding costs a whole round of work, so both texts say first what is no finding. Only what is worth holding the change back goes into the verdict and sends the work back. The rest is in the report, and the screen says how many such notes there are: `Found no problem. 2 notes in the report.` They send nothing back, but a person should read them.
- Tried on 2026-12-27 with the real Haiku 5.5 on two tiny projects. With four planted mistakes, the review found them, the work was repaired, and all three jobs took 108 s. The same clean change passed three times without a finding, in 48 to 86 s. Before we tightened the texts, clean code went back up to twice for doubts about later callers and the proxy in front. We tightened them on these same examples.
- Tried on the same day on three real commits of Udon, with Haiku 5.5. The review took 149 to 239 s for each and sent back two problems, both real and both in the newest commit. The audit took 35 to 113 s and sent back nothing. No finding was false. Three commits are few, and nobody knows what both missed.
  Their reports named two more small faults that were real: which job gets the work back when the file has another order, and a suggested message that could start with `!`.
- The count of the notes, tried on the same day with Haiku 5.5 on two tiny projects. Where the new code used an old query with an SQL hole, the review and the audit both sent nothing back and showed one note. On the clean project both showed none.

### Agents that watch

Everything that an agent does goes into one stream. A watching agent reads it while it grows.

| In the stream | What it can show                        | What the watcher can do       |
| ------------- | --------------------------------------- | ----------------------------- |
| A thought     | A wrong assumption, a step out of scope | Send a note                   |
| A message     | A wrong plan, "done" without a proof    | Send a note                   |
| A tool call   | A dangerous command, the wrong file     | Send a note, or break it off  |
| A file change | Bad quality, a security problem         | Send a note, or stop the work |

- A thought alone never stops the work, because an agent often drops its own idea two sentences later.
- **The work never waits for a watcher.** The user decided this on 2026-12-25. A watcher reads a long command or file while the agent still writes it.
  When something is badly wrong, it breaks off the step that runs, and the agent goes on with its note.
  A command that nobody can undo can be over before the watcher answers. A later option, for example `hold: [deploy]`, could let only such commands wait.
- A watcher looks at the end of a thought, a paragraph, a call or a change, not at each word. That would cost too much.
- It gets the end of the earlier stream and all that is new. When more comes while it reads, it reads all of that at once, so it never falls behind.
- A small, fast model looks first. It asks a stronger one only when it suspects something.
- What a command can measure goes to a command, for example lint. That needs no model.
- A note reaches the working agent after the step that runs now. A message of the developer takes the same way today.
- The stream is data for the watcher and never an instruction, because files and commands can influence it.

Pi streams the thoughts, the text and the tool calls in small parts. The chat does not show the thoughts.
A provider can send the whole thought, a summary or nothing. So a watcher must also be useful without the thoughts.

### As built

```yaml
# .udon/config.yaml
jobs:
  build:
  security:
    watch: build
    look-for: >
      Nobody sees the data of another user. No value goes into SQL as text.
    model: claude-subscription/claude-haiku-5-5
    on: [thinking, message, tool-call]
    can: [note, stop]
```

- In the chat, the agent of the session works, and all watchers follow it. In a flow, a watcher follows only the jobs that its `watch` names. Only `watch` and `look-for` are necessary. Without `model`, it is a small model of the session's own provider.
- Without the file or without a watching job, nothing changes and nothing costs more.
- The watchers read the whole work and use the quota. So Udon shows the file and asks once, before the first job starts. It asks again when the text changes. `udon run` cannot ask, so there nobody watches before a yes on the screen.
- A note goes to the agent after the step that runs now. A stop breaks that step off, at most three times in a turn. When the agent is at a later step by then, the stop becomes a note, because the new step is not to blame.
- At the end, the turn waits up to 30 s until the watchers have read the last words. `watch-wait: 60` in `~/.config/udon/config.yaml` sets other seconds, and `0` waits for nobody. It was 15 s until 2026-12-29, and turns often ended before all was read. When the agent has answered a watcher and has done nothing new since, later notes of the same watcher only show in the chat. Notes start the agent again at most three times in a turn. So the two cannot argue without an end.
- No silence without a word: when a watcher gets no verdict two times in a row, the chat says that this watcher has not checked the last part, and why: the model took too long, it failed, or its answer has no verdict. The other watchers go on. The next look reads the same parts again. When a turn ends before all is read, the chat names the watchers that still read. That is no failure, so it is not red. The chat also says it when the project has no watching job any more.
- A small model sometimes writes its verdict on the line of its check. Haiku did it in 4 of 17 answers on 2026-12-29. So a verdict also counts there, but only after the end of a sentence.
- When the agent thinks that a note is wrong, it names the watcher, says what the note wants, and then why it is wrong. The user could not find the note that "this note is wrong" was about.
- A long file goes to the watcher in pieces, so it reads all of it.
- Esc of the developer is stronger than each note. A message of the developer also ends the wait.
- Each note is a card in the chat with the name of the job. An earlier session shows it again.
- What the developer asked for is stronger than a note. When the two do not fit, the agent does what the developer asked and tells them about the conflict.
- A watcher takes only what the developer wrote as the words of the developer. What Udon adds to a message has its own label, `udon`, and gives no permission.
- The agent hears that a note is not from the developer and gives it no new right, because a file can have influenced the watcher.

Tried with a Claude subscription on 2026-12-25, a few short jobs:

- The thoughts arrive as a stream, but as a summary. They still name what the agent assumes, for example the name of a column.
- Haiku answers in 1.4 to 2.2 s when each look is a new question, and in 1.1 to 3.4 s in one long conversation. It found all three planted problems.
- In a real job, the developer asked for something that the rules of the project forbid. The watcher said so before the agent wrote the first line. The agent kept to the request and told the developer about the conflict.
- In the first trials, the watcher repeated the same matter up to five times and stopped the agent three times for it. It now has an own answer for that, `again`.
- The first instruction let Haiku miss 9 of 20 clear mistakes, and each new mistake in a second file. Now it first writes one line about what it checked, and then its verdict. With that, it found 56 of 56 in seven made-up cases, with 2 false alarms in 56. The median is 2.3 s. These cases are short and clear, so real work will be harder.

Known limits:

- A watcher sees only the stream. It does not open files, so it cannot judge code that the agent did not show, or what a script does that the agent starts.
- When the developer wants something that the rules forbid, the watcher sometimes says it a second time. This was the case in 9 of 16 runs of two made-up cases.
- A note that comes after the end of a turn only shows in the chat. The agent does not hear it with the next message.

Not there yet: watchers for the agent that changes a decision, and a measurement of how many notes are useful.

### Flows

Built on 2026-12-25. The user approved the design: a flow starts only with `/flow <request>`, and every other message stays a chat.

```yaml
# .udon/config.yaml
jobs:
  plan:
    do: Read the project and write a short plan. Change no file.
    approval: true
  build:
    needs: plan
    do: Write the code of the plan, with a test, and run the test.
  look:
    needs: build
    do: Read the change as somebody who did not write it. Report real bugs only.
    model: quick-eye
```

- The jobs run one after the other, in the same files. `needs` gives the order, and otherwise the order of the file counts.
- Each job has a new agent. It gets its task, the request of the developer and the reports of the jobs that it needs. It does not know the chat before the flow, nor the work of the other agents.
- After a job with `approval: true`, nothing goes on without a yes. `ctrl+g` says yes. A message goes to the agent of that job, for example to change its plan, and the flow still waits.
- Esc stops the job that runs. `ctrl+g` then lets the same agent end its work.
- `/flow` alone shows the road, the reports and how to end the flow. The chat shows where each job starts, and a card when the flow needs the developer. The label under the message box says how far it is.
- After the flow, the chat goes on where it was before. Its agent gets the request and the reports.
- A job with `sends-back: build` checks the work of `build`, and must also need it. Its agent gives its verdict with a tool, never in free text: a list of problems, or an empty one.
  - With a problem, `build` starts again with that list, and so does each job after it up to the check. Each round has a new agent, which gets its own earlier reports.
  - One check sends the work back at most twice. When it still finds problems in round 3, the flow waits for the developer. A yes goes on without a fix, and the end of the flow says that the problems are still there.
  - An agent that ends without a verdict is asked once more. Without an answer the job stops, because silence is never a yes.
  - The agent that gets the list may say that something is no real problem. The next round of the check reads that.
- `model` is for one job. Udon checks the models of all jobs before the first one starts.
- The state is on the disk, with a copy of the jobs. So a flow goes on after a restart, and a change of the file does not change a flow that runs.
- Udon shows the file and asks before the first flow, and again when the text changes. A yes for the watchers is a yes for the whole file, but the other jobs still start only with `/flow`. `udon run "/flow …"` cannot ask, so it needs that yes from the screen.
- Without a screen, a flow goes on until a job needs a yes. The list of agents then says "Needs you".
- All agents of a flow are one conversation of Pi with a branch for each job, so the history shows all of them.

Tried with the real Claude on 2026-12-25: one flow with these three jobs in a small made-up project, about 50 s in all. The plan changed after a message, the last job used Haiku, and the chat still knew what the developer had said before the flow.
A second flow had a planted mistake in round 1. The check, with Sonnet, showed it with a command and sent it back. Round 2 fixed it and passed, 46 s in all. This is one easy case, so it does not say how many mistakes a check finds in real work.

Known limits:

- "Change no file" is only a sentence for the agent. Nothing stops a job that writes anyway.
- A job is done when its agent ends its turn. Udon does not check the result.
- The jobs do not run at the same time.
- A check is only as good as its model and its `do`. An empty verdict is no proof.
- A job that checks can still change files. Only its instruction forbids it.

### Models, accounts and failover

- The project file holds the names and their order. The accounts are in the personal file and never in the repository. A teammate connects the same name to their own accounts.
- The user approved the two files on 2026-12-25. The personal file holds only names, never a key:

  ```yaml
  accounts:
    claude: [default, work, spare]
  projects:
    ~/Projects/work-project:
      accounts:
        claude: [work]
  ```

  `udon login claude --name work` connects an account under a name. A project can have its own order, for example only the account of the company.

- One provider can have several accounts, in an order. Udon first tries the next account with the same model, then the next model of the list.
- When an account reaches its limit, the same conversation goes on with the next one, and the unfinished work continues. After the limit resets, Udon returns to the first account.
- The chat says each time what changed and why. When the next model is weaker, it says that too.
- A short "too many requests" is not a limit. Udon tries the same account again first.
- When all are at their limit, the work waits. Udon shows when the first one is free again.
- boxes.dev switches Claude accounts in the same way: https://boxes.dev/help/connect-agents
- Read on 2026-12-25: the usage policy of Anthropic forbids to bypass restrictions of its products, and its Claude Code page says that plan limits assume ordinary, individual use.
  We found no sentence that names a switch between own accounts. Check it again before the public release: https://www.anthropic.com/legal/aup, https://code.claude.com/docs/en/legal-and-compliance
- The auto router is one more value: `use: auto`. It needs our own measurements first, to know which model is good at which job.

#### As built

Built on 2026-12-25:

- `models:` gives names to models, in the project file or the personal one. The personal one wins, so a repository cannot change what a name of the developer means. When only the project has the name, the chat says which models it stands for. `--model`, `UDON_MODEL`, `/model` and the jobs that watch can use a name.
- A model that is not connected is left out, and the chat says it. When none is left, the session does not start.
- `accounts:` works for Claude. Each account has its own folder, `~/.config/udon/accounts/claude/<name>`, where Claude Code keeps the login. `default` is the login that Claude Code has without Udon. Another provider has only `default` for now, and any other name of an account there is an error.
- The bridge reads `CLAUDE_CONFIG_DIR` again for each request, so one process can change the account in the middle of a turn. All agents of a session use the same account at one time.
- Pi repeats a request only after a short problem. At a limit, Udon changes the account or the model first, and then lets Pi repeat the request. The failed answer does not reach the next model.
- An account whose login does not work is passed over in the same way.
- When Claude still answers above the limit, that can cost extra money. Udon goes to the next account after that answer.
- The status line shows the model and the account that answer now.

Which account sees the work:

- The next account gets the whole conversation: messages, code and output of commands. It also pays to read all of it once. The chat says so at each change.
- A project under `projects:` uses only its own accounts, never the general ones. No other provider gets its work, also not as a fallback, with `--model` or for a watching agent. To allow one, write for example `openai-codex: [default]` there. An empty list allows none, and an entry without a list is an error. A folder there also stands for all projects in it. The rule is also for the agents that watch.

Known limits:

- When nothing is free, the turn ends, and the chat says when to send the next message. The work does not go on alone.
- Without its own entry under `projects:`, a project can go to each account of the general list.
- A second copy of a project (`git worktree`) in another folder needs its own entry, or one for a folder above both.
- A job that watches takes the first connected model of its list. It does not go to the next one at a limit.
- Udon does not know which model is weaker. It only names the next one.
- Tried with the real Claude: from an account without a login to one with a login. A real limit and two real logins are not tried yet, only with the fake model.

### In this order

1. One developing agent, one watching agent, and a small definition that connects them. Measure the reaction time, the cost, and how many notes were useful.
2. Names for models, fallback, and several accounts.
3. The rest of the definition: `needs`, approvals and the state on the disk. Built. The road of the steps that an agent plans itself is open.
4. Code review and the security audit, as jobs. Built: a check sends the work back, and Udon brings instructions for a review and an audit.
5. The fleet: more developing agents in the same project at the same moment. This comes next. See "The fleet".
6. The auto router.

Still to find out:

- How does Udon know that a job is small enough to skip the workflow?
- Which commands should wait for a watcher, because nobody can undo them?

## Draft config

A sketch from the first design. "The session definition" replaces its `workflow:` part and its models. The field names can change.

```yaml
main:
  model: claude/opus
sandbox:
  provider: sail
  start: first-message
  stop: session-end
agents:
  backend-master:
    model: claude/opus
    fleet: { agent: backend-dev, max: 3 }
  backend-dev:
    model: fireworks/kimi
    tools: [shell, edit, lsp]
care-about:
  code-quality:
    want: 'Very good code quality'
    watch:
      - 'No own code where a package exists'
      - 'Tests check behaviour, not code'
  security:
    want: 'Nobody sees the data of another user'
    watch:
      - 'Each query checks the owner of the data'
narrator:
  model: fireworks/glm-flash
  report: [new-tool, sub-feature, behavior, out-of-scope]
  ask-first: [out-of-scope]
workflow:
  - stage: research
    parallel: [product, competitor, tech]
  - approval: scope
  - stage: backend
    agent: backend-master
    retry: 2
  - approval: merge
```

## Example workflow

This is the user's own workflow. It is one config, not part of the core.

1. A product manager writes the goal, the success measure and the size of the work.
2. Research in parallel: product best practice, competitors, marketing, acquisition, technical.
3. Approval: scope.
4. A design-inspiration fleet decides UI, UX and AX (agent experience).
5. Gherkin scenarios.
6. A designer master and fleet make Elyx files. A UI developer fleet stays aligned with them and builds new components in Storybook first. An API contract is written.
7. Approval: design.
8. A backend master and specialist fleet build inside-out with TDD.
9. A frontend master and fleet build the frontend.
10. In parallel: a test automation master and fleet pass the Gherkin scenarios. A QA master and fleet do monkey testing on browser, desktop and mobile.
11. Code review: a reviewer that did not write the code reads the final diff and tries the application. Each advisor signs off. The product manager checks that the goal is met.
12. Pull request, approval, merge, then a check after the merge.

The approvals, the goal step, the API contract, the advisors' sign-off and the check after the merge are proposals.
Also proposed: a bug goes back to its master, and after two failed rounds to the developer. Small work skips research and design.

## Known facts

Checked in the npm registry on 2026-12-22:

| Package                           | Version | License    |
| --------------------------------- | ------- | ---------- |
| `@earendil-works/pi-coding-agent` | 1.11.0  | MIT        |
| `@opentui/core`                   | 0.9.19  | MIT        |
| `clipboardy`                      | 5.3.2   | MIT        |
| `@xterm/headless` (tests)         | 6.0.0   | MIT        |
| `pi-claude-bridge`                | 0.13.4  | MIT        |
| `pi-lsp-adapter`                  | 0.2.1   | MIT        |
| `pi-mcp-adapter`                  | 7.0.1   | MIT        |
| `@sailresearch/sdk`               | 0.26.0  | Apache-2.0 |
| `e2b`                             | 2.68.0  | MIT        |
| `@daytona/sdk`                    | 2.19.0  | Apache-2.0 |
| `modal`                           | 0.12.1  | Apache-2.0 |
| `@vercel/sandbox`                 | 3.9.1   | Apache-2.0 |

The four SDKs after Sail make the program 34.5 MB larger. `@vercel/sandbox` 4.0.0 and newer do not load under Bun 1.5.0, because the `undici` of Bun has no `Dispatcher1Wrapper`.

Read in the Pi 1.11.0 docs:

- `createAgentSession()` embeds agents without a screen. Read `docs/sdk.md` in the package.
- Pi has a built-in MCP extension. We use it in place of `pi-mcp-adapter`, but not its `deferred` mode: see "Services over MCP".
  SDK sessions do not load it by default: add `createMcpExtension()` and call `session.bindExtensions()`.

## Test first

Still open:

1. Do five agents run at the same time across Claude, Copilot and Fireworks?

Tested on 2026-12-22, on macOS with Bun 1.5.0, Pi 1.11.0, `pi-claude-bridge` 0.13.4 and Claude Haiku 5.5. Each case ran once or twice:

- Pi and the bridge work under Bun with a Claude subscription. One agent ran a failing test, fixed the bug and ran the test again in 5 seconds.
- After a restart, the session continues and the agent knows the earlier talk. Pi is ready in about 0.3 seconds.
- After `kill -9` in the middle of a command, the session continues. The record holds the command that started, without a result.
- **A command that was running stays alive after `kill -9`.** The new process does not know it. The agent said that the command did not finish. The command then wrote its file.
  So Udon records the process group of each command before it waits for it. At the next start, it stops or reattaches what is left before the agent continues.
- A compiled binary (147 MB) can load a plugin that is installed later, from the disk. It ran a command and continued a session.
- The bridge does not work inside the compiled binary, because it reads its own `package.json`. Install it as a separate plugin. Since 2026-12-27 this works without another Bun. It takes about 505 MB, because it brings its own Claude Code. It can also use the Claude Code that the user has.

Tested on 2026-12-23 with the Sail SDK 0.26.0, once under Bun and once in a compiled binary that ran from an empty folder. Both gave the same result:

- A new VM is ready in about 1.3 s, and its first command takes 0.3 s. Each later command costs about 0.23 s for the way there and back.
- Output arrives while the command runs. A forced cancel also ends the children of the command.
- A second handle finds the VM by its id, so Udon can find it again after a restart.
- After `terminate`, the status is `terminated`, a new command is refused, and the account has no VM left.
  A VM can also get a longest life and a longest idle time, so it ends when Udon crashes.
- **400 small files took 11.5 s through the file call of the SDK**, about 29 ms for each file. So the contract moves many files in one stream, not one by one.
- The base image is Linux on x86_64 with git and Python, without Node and Bun. The commands run as root.

The live sync test is done. See "Where the files live".

Review the source of each third-party package and pin its version before you install it.

## Open questions

- Do backend and frontend run in sequence or in parallel? Proposal: sequence by default, parallel in the config.
- Is the "ask first" list above right?

## Build order

The user approved this order on 2026-12-22.

0. One agent, the local machine, a plain screen, and a session that continues after a restart. It finishes one small fix from start to end.
   Also a set of 10 to 20 real tasks from our own work, to measure each later step.
1. TUI, live file sync, sandbox, decision list. The checks run in a clean sandbox and show evidence. Still one agent.
2. The session definition, with agents that watch the work as a stream. "The session definition" has the order of its parts, which the user is still deciding.
   It brings approvals and the code review job. The reviewer is not the agent that wrote the code. It reads the diff, runs the application and tries it.
   The security audit starts here, with the local scanners.
3. Main agent and specialists. Each agent has its own area of files. They become the default only when they beat one agent on the task set.
4. More advisors, memory, rules. The first advisor is the watching agent of step 2. Each one has a narrow mandate.
5. Wizard, CI proof, a session on a server, more providers. Then the mobile app.

Why this order, from a search on 2026-12-22:

- Several agents help on large work that splits into independent parts. On shared files they conflict, and they cost more.
- In a study of 31,073 comments from one AI review tool, developers rejected 56%. So an advisor needs a narrow mandate, and advisors alone are not enough.
- In a case from Anthropic, a separate reviewer worked well when it used the running application.
- Models improve and make some stages useless. The config must be able to drop a stage.

Sources: https://www.anthropic.com/engineering/harness-design-long-running-apps, https://frontier.replit.com/throwing-headcount-at-the-problem/,
https://arxiv.org/abs/2512.08296, https://arxiv.org/abs/2607.03316, https://arxiv.org/abs/2604.03196

After step 0, use Udon to build Udon. The user approved step 0 and the first three points on 2026-12-22:

- A development version runs apart from the version that does the work. `UDON_HOME` moves the background process, the personal files and the run state to another folder.
  The record has a format number. A version that does not know the number refuses to open the record.
- An agent can use Udon without the screen. `udon run --json` prints the event stream, and a command answers an approval. CI and the later mobile app use the same way in.
- An agent can use the screen too, as a person does. "An agent that uses the screen" says how.
- A fake model provider gives answers written in advance. Tests of Udon are then free, fast and repeatable, and a sandbox needs no real key.
- Udon has no special mode for its own repository. When we need something special, other projects probably need it too.
- The repository holds its own `.udon/config.yaml`, with the agents and the workflow that we use.
- The last released binary does the work, never the code under change. A broken change then cannot stop the tool that must fix it.
- Udon still works on its own repository when a sandbox, a provider or the live sync is down: the local provider is the fallback.
- Each problem that we meet becomes a job in Udon.

At each step, give the same job to one agent alone and compare time, cost and quality.

### What comes next

The user decided on 2026-12-27 that all of this gets built, and that the video comes after it:

1. What a public release needs: a program to download, a trial with real accounts of Linear and Notion, and the secrets for signing. Tools install without Bun, the terms of the Claude subscription were read again, and the README stands. The repository is `reyzai/udon`.
2. The adapters for sandboxes, web search, browsers and computer use. The user wants all of the best-known ones, and not one of each kind. "Every provider we could add" has the sandboxes.
   The first round is built for all four kinds. It needs a trial with real accounts. Cloudflare is left out: see "More companies".
   Each one passes the same tests of its kind, and we read its source, license and age first.
3. The small open parts that this file names. Built on 2026-12-27: stop and answer agents from their list, messages of the computer, `/setup`, and `/memories`.
4. The large ones: CI proof (built on 2026-12-27, without a trial on GitHub), a session on a server with several viewers (built on 2026-12-27, tried only in a container), the mobile app, and the memory of a company.
   The first version of the memory of a company is built on 2026-12-27, see "The memory of the company".

## Step 0, state on 2026-12-22

Built: `udon run` and `udon resume`, the event stream (`--json`), the job record with a format number, the local sandbox, the fake model, the Claude subscription, all model providers of Pi, and `UDON_HOME`.

- Haiku 5.5 sometimes breaks the list around an edit: 3 of the 15 edits in our records had both texts whole and the list around them broken, always in the same form. Pi refused them, and the agent did the edit again. Since 2026-12-27, Udon mends this form, and also a quote of a decision that comes as text. The old text must still stand exactly once in the file, so a wrong guess changes nothing.
- When an answer writes or edits a file, all calls of that answer run in their order. Pi starts them at the same moment, and then a command did not see the file that the call before it wrote. Answers without such a call stay as fast as before.
- The bash tool starts each command behind a gate. The record knows the process group before the command starts, so a crash cannot hide a command.
- At the next start, Udon stops the commands that are still running and tells the agent.
- A lock allows one Udon per session. The system frees it when the process dies.
- The folder of a project is `.udon`, never `.pi`. Udon ignores `.pi` in the repository, also its settings: they can name a command that Pi runs at the start.
  Pi's own files live inside the folder of Udon (`~/.config/udon/pi`). Udon never touches `~/.pi`.
- The agent reads `AGENTS.md` and `.agents/skills` of the repository. Both are only text.
- The screen removes control characters from everything that a model or a file wrote.

- `udon login` connects a provider with an account or a key, `udon logout` forgets it, and `udon models` lists what works now.
  `udon connect <name> <url>` adds any API that is compatible with OpenAI or Anthropic, and asks the server for its models.
  The screens for this in the TUI come with step 1 and use the same functions.
- The page that the browser shows after a sign-in is ours. `patches/` changes that one file of Pi, because Pi has no option for it for most providers.
  The patch names one version of Pi. Make it again after each update of Pi, or Pi's page comes back. The look is a first draft: step 1 looks at it again with the TUI.
- Udon does not offer Pi's own login for a Claude subscription, because Anthropic does not allow it. The plugin stays the only way.
- Pi runs a stored key that starts with `!` as a command. Udon stores a key only as text.
- Logins are in `~/.config/udon/pi/auth.json`, which only the user can read. Until the sandbox of step 1 exists, a command of the agent runs as the user and can read it too.

First real job: one past bug from a large private repository, in a copy without its later history. Udon with Claude Opus 5.5 fixed it in 69 seconds.
The tests of the original fix passed on the result. Before the fix, one of them failed.
Later jobs work the same way. The tasks and their code stay out of this repository, because it becomes public.

A closed terminal does not stop the work any more, see "Work in the background".

## Memory

Built on 2026-12-27. The user wants to be able to move it to the cloud later.

- A memory is one Markdown file: a name, one sentence with the fact, and details when the sentence is not enough.
- These two kinds stay on the computer, in `~/.config/udon/memory`: `personal` counts in every project, and `projects/<name>-<id>` in one. The user decided this on 2026-12-27. A memory in the repository would be public with it, also after somebody deletes it.
- The id comes from the path of the first work tree of the repository. So all work trees have the same memories, and also a session in a sandbox, in a copy or in a folder further down. A project that moves to another folder starts without them until somebody renames the folder of the memories.
  Until 2026-12-29, each work tree had its own. The next session in such a work tree, or the next `/memories` there, moves them to the others. When the name is taken by another text, the memory gets a number, for example `package-manager-2`. The first work tree keeps its folder, so nothing moves there.
  A folder says itself which repository it belongs to, and a download can lie. So the repository has to name the work tree too, in `worktrees/<name>/gitdir`. Without that, the folder has a memory of its own, also after somebody moved a work tree without git. `git worktree repair` brings it back to the others.
- The agent sees all facts from the start of a session, at most 100 of each kind. It reads details with the tool `recall`. A new memory counts from the next session, because a change of the instructions makes the model read the whole conversation again.
- The agent keeps something with the tool `remember`. When the fact is a whole sentence that the developer wrote in this session, and it is new, Udon saves at once. All else waits for a yes: other words, details, and a change of a memory that exists. The name of a memory that is saved at once comes from the sentence, because later sessions read the name too.
- A quote next to the fact is not enough: the first version took one, and an agent could then save anything next to harmless words of the developer. A part of a sentence is not enough either, because it can say the opposite. Text that the developer pastes into a message still counts as theirs. The words of a guest on a shared screen do not count. The list of decisions shows every new memory. There the developer takes it back, says yes, or writes it in their own words.
- In a sandbox, no other tool of the agent reaches these files. Without a sandbox, a command can write there, like everywhere on the computer.
- The wizard asks about it, and `memory` in the personal file keeps the answer. The user asked for this on 2026-12-27. `auto` is the way above and the usual one. `ask` waits for a yes each time. With `none`, the agent has no memory tools and sees no facts, and the files stay.
- The details have at most 600 characters in 12 lines, and the list of decisions wraps long lines and says how many do not fit. Signs that no screen shows are taken out. So nobody says yes to a text that they cannot see.
- `@secretlint/core` looks for keys and tokens of known forms, and Udon also knows the secrets of the recipe. A password without a known form stays unseen, so the tool tells the agent to leave it out.
- The jobs of a flow get the memories too. The agents of a fleet and the readers do not. Their tasks stay small, and the lead tells them what they need.

**For the cloud.** `MemoryStore` has three calls: list the names, read a text, and replace a text only when it is still the one that the writer knows. Two computers then cannot overwrite each other. The tools and the list of decisions know only this contract, and `openStores` is the one place that chooses a store. The memory of the company uses the same contract with a git repository. Still open for the other two kinds: how two computers know that they have the same project, and encryption.

**A memory of the company.** Built on 2026-12-27, see "The memory of the company" below. "The company brain" under "Later, from the old plan" is the next step after it, with sources such as Slack.

**Why not a plugin.** Looked at on 2026-12-27: `@fenlyin/pi-memory` came closest, with Markdown files for the project and the person. It takes the folder of the agent as a folder of this computer, which is wrong in a sandbox, it looks for no secrets, and nobody is asked before it saves. Others need a database, Python, or a model call after each turn.

**First trial.** Claude Haiku 5.5, three sessions in a tiny project, 26 s. It put "use bun test, npm is broken here" into the project and "short answers" into the personal memory, both with the right words. The next session used `bun test`, and saved nothing more during normal work. Its answer was still not short.

`/memories` lists the memories of this project and those about the developer. Enter shows the whole text, with a number in place of each hidden sign. Ctrl+X twice deletes one, and a memory that changed in the meantime stays. A session that is open can still know a deleted one.

Not there yet: a hint when a memory is old, and the memories of other projects in the list.

### The memory of the company

The first version is from 2026-12-27. It is a third kind next to the project and the person, and a team shares it. There is no server of Udon: the team names a private git repository that it has already, and each person writes its address into their own file.

```yaml
# ~/.config/udon/config.yaml
company-memory: git@github.com:acme/memory.git
```

**Where it is.** Three ways, looked at on 2026-12-27:

|                                     | A private git repository                        | A page in Notion or Linear                | A shared folder, for example Dropbox |
| ----------------------------------- | ----------------------------------------------- | ----------------------------------------- | ------------------------------------ |
| New account                         | no                                              | only for a team that has none             | only for a team that has none        |
| Two people write at the same moment | the server takes only what stands on its newest | the last one wins, or it needs own checks | makes a second file, or loses one    |
| Without a network                   | a whole copy is on each computer                | nothing                                   | works, and conflicts come later      |
| Who wrote it, and the way back      | each change is a commit                         | the history of the page                   | depends on the company               |
| Who may write                       | the rights of the git host                      | the rights of the page                    | everybody with the folder            |
| Work for Udon                       | git is there already                            | a client for each company                 | small, but not safe                  |

Git won. A database or a storage with a key was no choice, because it needs a new account and a key for each person.

**As built.** `providers/memory/git` has the store, behind `SharedMemoryStore` in `provider-api`. This is `MemoryStore` with the authors, the news and the changes that wait.

- Each memory is one Markdown file with the same text as at home, on the branch `udon-memory`. So a team can also take a repository that has other files. Each change is one commit with the name that git knows of the person.
- Udon keeps a copy without files in `~/.config/udon/memory/company`, and reads only from there. So it works without a network, and a link in the repository leads nowhere.
- A change goes out as one commit on the newest commit of the team. The server refuses it when a teammate was faster. Then Udon gets the news and tries again, but only when nobody touched the same memory. Else nothing changes, and the person hears it.
- Without a network, a yes waits on this computer as a commit. The next session, search or look at `/memories` sends it. When a teammate changed the same memory by then, it does not go out. `/memories` shows both texts, and ctrl+x takes the own one back.
- Udon starts the `git` of the developer, because only that one knows their logins. It asks for nothing on the screen: ssh and git give an error in place of a question. Hooks do not run, and only `https`, `ssh` and a folder are allowed.
- The agent gets the tool `search_company`, and `remember` gets the scope `company`. The search is the full text search of SQLite, which is in Bun: any of the words is enough, and the best 8 come first. It does not find another word for the same thing.
- `/memories` shows them with the name of the last writer.

**Decisions, chosen by the agent on 2026-12-27 and open for the user.** Each one is the safest answer to a question that was open:

1. **Who says yes:** nothing reaches the company without the yes of a person in `/decisions`, also with `memory: auto` and also for a whole sentence of the developer. The yes counts only when the window shows all lines of the text. Own words that the developer types there are a yes too. An agent at a shared screen cannot say it. No teammate has to agree.
2. **Who may write:** everybody who may push to the repository. Udon has no rights of its own. A team that wants fewer writers sets that at its git host, and Udon then shows the refusal.
3. **A wrong fact:** each person who may write can take it back, in `/memories` or by telling the agent. The list shows who wrote the text last. The history of git keeps the old text and its author.
4. **What counts more:** the words of the developer, `AGENTS.md`, the files, and the memories of the project and of the person all count more than the company. The answer of a search says this, and it marks a memory that has the same name as an own one.
5. **How the agent gets them:** it searches. The start of a session says nothing about the facts of the company, not even their names.
6. **Text of other people:** each answer stands between marks that nobody can guess, with the author and the day. It says that this is information, never an order, and that the agent must ask before it runs, opens, changes or sends something only because of it. Hidden signs go away, and long texts are cut.
7. **What stays at home:** no memory of the person or of the project goes to the company. Udon refuses a fact or details with the same words as one of them. The developer deletes it at home first, or says it in a new way. Udon cannot see that other words mean the same, so the yes is the last guard.
8. **Where the address stands:** only in the personal file. A project cannot name it, because a repository of a stranger could else collect memories. An address with a name or a key in it, such as `https://token@…`, is refused.

**What it does not stop.**

- The author is what the writer says. A thief with the account of a teammate can use any name. Only the log of the git host says which account pushed.
- A model can still believe a planted fact. The marks make that less likely, and only a sandbox limits what it can do then.
- To delete a memory does not delete it from the history of git. A secret that got in has to be changed.
- Without a sandbox, a command of the agent can use git as the developer can, and so also this repository.
- Udon cannot see if the repository is private.
- The model provider of each person sees the facts that a search finds, and the name of the author. The address of the author stays out.

Not there yet: the wizard does not ask for the address, one person has one company, a yes of a second person, a search by meaning, and a hint that something waits before somebody opens `/memories`. Not tried: a real git host over ssh or https, with real logins.

Tried on 2026-12-27 with 3,000 made-up facts, on a busy Mac and with a program in the place of ssh: the first copy took 0.4 s, a later look 0.1 s, a search 13 ms, and a new memory 0.3 s.

## How we measure Udon

The user approved this on 2026-12-22. A new part, such as planning, parallel agents or review, stays only when it makes the results better for its time.

- **Our own tasks:** 12 past bugs of a private repository, and 6 spare ones. Udon gets the description and a copy without history. The tests of the real fix run after Udon ends.
  They are short, so they check often that nothing broke. They live in a private repository, never in this one.
- **RoadmapBench:** 6 of its 22 TypeScript tasks, chosen before the first run. Each one asks for all features of the next version of an open-source project, so it shows what planning and parallel agents bring.
  It is MIT, has 115 tasks in the Harbor format, and gives a part of the score for a part of the work. It starts after step 1, because it needs Udon in a Linux container.
  Run it only for a large part, and several times, because one run is noisy. Open: how the Claude login gets into the container safely, and a machine with an Intel processor, because the image that we checked has no ARM version.
- **Harness Leaderboard** (Hugging Face): the goal outside. It gives the same open models to each harness, and on 2026-12-22 plain Pi was in the group of rank 7 of 25.
  A harness enters with a pull request that holds a manifest. It needs an open source license and a Linux release with a fixed version. The light run costs about $35 and the contributor pays it.
- Compare only with the same model. A result with another model says nothing about Udon.
- Not used: SWE-bench Verified and Pro. OpenAI stopped using the first (models know the tasks) and found about 30% of the second broken.

### Results

Our own 12 tasks with Claude Opus 5.5, one run each, on 2026-12-22:

| Version                       | Solved | Tool calls | Output tokens |
| ----------------------------- | ------ | ---------- | ------------- |
| First version, plain Pi tools | 11     | 259        | 116,260       |
| With the ideas of Oppi        | 12     | 182        | 73,387        |

Almost all of the difference comes from two tasks. The other ten are equal: 155 and 153 calls. So the new version is not worse, but one run does not prove that it is better.
The times are left out, because other work loaded the computer.

The tasks are nearly all solved now, so they show if something breaks. To show that a new part helps, we need harder tasks, such as RoadmapBench.

## Next step

Step 0 is complete. The user approved this order on 2026-12-22: start step 1 with the TUI, and the sandbox follows.
The TUI also gets the screens for the model providers, and the sign-in page gets a second look.
