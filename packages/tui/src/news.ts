import { describeLeftover, describeVerdict, describeWaiting, describeWatchers } from '@udon/events';
import type { UdonEvent } from '@udon/events';

const TYPES = [
  'environment',
  'files_waiting',
  'leftover_command',
  'model_used',
  'retrying',
  'session_opened',
  'shortened',
  'sync_failed',
  'verdict',
  'watchers',
] as const;

/** What the chat says in a line of its own, because neither the developer nor the agent said it. */
export type News = Extract<UdonEvent, { type: (typeof TYPES)[number] }>;

export function isNews(event: UdonEvent): event is News {
  return TYPES.some((type) => type === event.type);
}

/** Gives an empty text when there is nothing to say. */
export function describeNews(event: Exclude<News, { type: 'environment' }>): string {
  switch (event.type) {
    case 'files_waiting': {
      const way = event.questions.length > 0 ? ['Type /questions to answer.'] : [];
      return [...describeWaiting(event), ...way].join('\n');
    }
    case 'leftover_command': {
      return `${describeLeftover(event.state)}: ${event.command}`;
    }
    case 'model_used': {
      return event.reason;
    }
    case 'retrying': {
      return `Trying again (${event.attempt}): ${event.reason}`;
    }
    case 'session_opened': {
      return event.isCopy
        ? `This session works in a copy of the project: ${event.folder}\nType /apply to bring its work to your project.`
        : '';
    }
    case 'shortened': {
      return 'The conversation got long, so the agent has a short form of its older part now. It can look up the rest.';
    }
    case 'verdict': {
      return describeVerdict(event);
    }
    case 'watchers': {
      return describeWatchers(event);
    }
    case 'sync_failed': {
      return `The files did not sync: ${event.reason}`;
    }
  }
}

export function isBad(event: News): boolean {
  return (
    event.type === 'files_waiting' ||
    event.type === 'sync_failed' ||
    (event.type === 'verdict' && event.problems.length > 0) ||
    (event.type === 'watchers' && event.problem !== '' && event.isCalm !== true)
  );
}
