import {
  addFleetCheck,
  findJobsFile,
  findPersonalFile,
  JOBS_FILE,
  listLooks,
  parsePersonal,
  parseProjectJobs,
  readConfig,
  writeFleetRules,
  writeOwnCares,
  writeTeamCares,
} from '@udon/config';
import type { NewFleetRules } from '@udon/config';
import { compareTexts, findProject } from '@udon/workspace';
import type { Trust } from '@udon/workspace';

import { writeCareHead } from './care-text.ts';
import type { Cares } from './care-text.ts';
import type { RecipeDialog, RecipeQuestion } from './recipe-gate.ts';
import type { UsefulCheck } from './useful-check.ts';
import type { Workplace } from './workplace.ts';

const NOT_SAVED =
  'Nothing is saved, because the developer did not say yes. Ask what they want to change.';

export interface ProjectFileOptions {
  /** Without it, the answer is no. */
  readonly dialog: RecipeDialog | undefined;
  /** The folder with the personal file. */
  readonly home: string;
  readonly place: Pick<Workplace, 'isCopy' | 'writeFile'>;
  readonly record: Trust;
}

/** What Udon wants to write into the file. */
interface Change extends Pick<RecipeQuestion, 'cares' | 'check' | 'dropped' | 'kind'> {
  readonly before: string;
  readonly text: string;
}

/** The config file in the project of the developer, also when the agent works in a copy. */
export class ProjectFile {
  readonly #options: ProjectFileOptions;
  readonly #project: string;
  #onCares: (() => Promise<void>) | undefined;

  private constructor(project: string, options: ProjectFileOptions) {
    this.#options = options;
    this.#project = project;
  }

  /** `folder` can be any folder of the project. */
  public static async open(folder: string, options: ProjectFileOptions): Promise<ProjectFile> {
    return new ProjectFile(await findProject(folder), options);
  }

  /** Empty when there is no file. */
  public async read(): Promise<string> {
    const file = Bun.file(await findJobsFile(this.#project));
    return (await file.exists()) ? file.text() : '';
  }

  /** Writes the rules for fleets after a yes of the developer. Rejects without it. */
  public async saveFleet(rules: NewFleetRules, signal: AbortSignal): Promise<void> {
    const before = await this.read();
    const text = writeFleetRules(before, rules);
    if (!(await this.#ask({ before, kind: 'fleet-rules', text }, signal))) {
      throw new Error(NOT_SAVED);
    }
    await this.#write(before, text);
  }

  /** Tells the one that starts the watchers when they have to look for something else. */
  public tellCares(listener: () => Promise<void>): void {
    this.#onCares = listener;
  }

  /** What the agent gets before the developer says what matters to them. */
  public async writeCareHead(): Promise<string> {
    const [text, { cares }] = await Promise.all([this.read(), readConfig(this.#options.home)]);
    return writeCareHead({ personal: listLooks(cares), team: parseProjectJobs(text).cares });
  }

  /** Writes what the watchers look for after a yes of the developer. Rejects without it. */
  public async saveCares(cares: Cares, signal: AbortSignal): Promise<void> {
    const [before, own] = await Promise.all([this.read(), this.#readOwn()]);
    const text = writeTeamCares(before, cares.team);
    const ownText = writeOwnCares(own, cares.personal);
    const dropped = listLooks(parsePersonal(own).cares)
      .map(({ name }) => name)
      .filter((name) => !cares.personal.some((care) => care.name === name));
    if (!(await this.#ask({ before, cares, dropped, kind: 'cares', text }, signal))) {
      throw new Error(NOT_SAVED);
    }
    if ((await this.#readOwn()) !== own) {
      throw new Error('Nothing is saved, because the personal file changed in between.');
    }
    if (text !== before) {
      await this.#write(before, text);
    }
    if (ownText !== own) {
      await Bun.write(findPersonalFile(this.#options.home), ownText);
    }
    await this.#onCares?.();
  }

  /**
   * Asks if each fleet of the project gets a check that helped in the last one. After a no, it does
   * not ask about this check again.
   */
  public async offerCheck(check: UsefulCheck, signal: AbortSignal): Promise<void> {
    const { dialog, record } = this.#options;
    if (dialog?.isThere?.() !== true || record.isRefused(this.#project, check.name)) {
      return;
    }
    const before = await this.read();
    const text = addFleetCheck(before, check);
    if (text === undefined) {
      return;
    }
    if (await this.#ask({ before, check, kind: 'fleet-check', text }, signal)) {
      await this.#write(before, text);
    } else if (!signal.aborted && dialog.isThere()) {
      // Without a screen, nobody said no.
      record.refuseCheck(this.#project, check.name);
    }
  }

  async #readOwn(): Promise<string> {
    const file = Bun.file(findPersonalFile(this.#options.home));
    return (await file.exists()) ? file.text() : '';
  }

  async #ask({ before, text, ...question }: Change, signal: AbortSignal): Promise<boolean> {
    const isAllowed = await this.#options.dialog?.allow(
      {
        ...question,
        ...(before !== '' && { changes: compareTexts(before, text) }),
        isFirst: before === '',
        recipe: text,
        secrets: [],
      },
      signal,
    );
    return isAllowed === true;
  }

  async #write(before: string, text: string): Promise<void> {
    const { place, record } = this.#options;
    if ((await this.read()) !== before) {
      throw new Error(`Nothing is saved, because ${JOBS_FILE} changed in between. Try it again.`);
    }
    const file = await findJobsFile(this.#project);
    // The agent of a session in place can put a link there after the look.
    await (place.isCopy || place.writeFile === undefined
      ? Bun.write(file, text)
      : place.writeFile(file, Buffer.from(text)));
    // The yes was for the rules, so it does not count for jobs that nobody has allowed yet.
    const trusted = record.trustedJobs(this.#project);
    // Agents that the developer allowed and somebody took out: the next question has to show that.
    if (trusted === before || (startsNothing(before) && startsNothing(trusted ?? ''))) {
      record.trustJobs(this.#project, text);
    }
  }
}

/** Without agents of its own, there is nothing in the text that a yes could let in by accident. */
function startsNothing(text: string): boolean {
  try {
    const { fleet, services, watchers, workers } = parseProjectJobs(text);
    return fleet === undefined && [...services, ...watchers, ...workers].length === 0;
  } catch {
    // An earlier Udon could read it.
    return false;
  }
}
