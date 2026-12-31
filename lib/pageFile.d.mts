/**
 * Types for pageFile.mjs, the described page file check. The server and the screens read them;
 * keep them in step with the check, which is what actually decides.
 */

/** A setting the person can change. */
export interface PageSetting {
  id: string;
  label: string;
  type: 'text' | 'number' | 'boolean' | 'choice';
  options?: string[];
  default?: string | number | boolean;
  hint?: string;
  /** The declared host the typed value is sent to; shown on the field. */
  sendsTo?: string;
}

/** One field of the page's own entries. */
export interface PageField {
  id: string;
  label: string;
  type: 'text' | 'longtext' | 'number' | 'boolean' | 'date' | 'datetime' | 'choice' | 'image' | 'days'; // prettier-ignore
  options?: string[];
  required?: boolean;
  /** What a new entry starts on: `today` for a date, `now` for a date and time, or an option. */
  start?: string;
}

/** A plain value a query parameter may hold. */
export type PageParam = string | number | boolean;

/** A kind of data a page may ask for without naming who has it. */
export type DataKind = 'money' | 'health' | 'meals' | 'home' | 'printers' | 'watchlist';

/** A day or days a date field can be asked for, counted as the person does. */
export type DateWord = 'upcoming' | 'past' | 'this-week';

/** One condition on a source's rows. */
export type PageCondition =
  | { field: string; equals: PageParam; when?: never }
  | { field: string; when: DateWord; equals?: never };

/** A source's filter: one condition, or a list holding one of each kind. */
export type PageWhere = PageCondition | PageCondition[];

/** Where a block gets its data. */
export type PageSource =
  | {
      id: string;
      kind: 'entries';
      where?: PageWhere;
      sort?: { field: string; dir: 'asc' | 'desc' };
      limit?: number;
    }
  | {
      id: string;
      /** The person says where it comes from: their own entries, an extension or a service. */
      kind: 'pick';
      data: DataKind;
      where?: PageWhere;
      sort?: { field: string; dir: 'asc' | 'desc' };
      limit?: number;
    }
  | { id: string; kind: 'cortex'; query: string; params?: Record<string, PageParam> }
  | {
      id: string;
      kind: 'connector';
      connector: string;
      query: string;
      params?: Record<string, PageParam>;
    }
  | { id: string; kind: 'http'; url: string; rows?: string; every?: number };

/** Something a button on a row can do. */
export type PageAction =
  | { id: string; label: string; kind: 'set'; field: string; value: unknown }
  | { id: string; label: string; kind: 'delete' }
  | { id: string; label: string; kind: 'connector'; connector: string; action: string }
  /** One of the picked kind's own actions, whichever service serves it. */
  | { id: string; label: string; kind: 'run'; action: string };

/** One piece of the screen. */
export type PageBlock =
  | { type: 'text'; text: string }
  | { type: 'note'; source: string; title: string; body: string }
  | {
      type: 'list';
      source: string;
      title: string;
      subtitle?: string;
      meta?: string;
      actions?: string[];
    }
  | {
      type: 'checklist';
      source: string;
      title: string;
      done: string;
      actions?: string[];
      /** One button that removes every ticked row, with Undo. */
      clearTicked?: boolean;
    }
  | {
      type: 'table';
      source: string;
      columns: { field: string; label: string }[];
      actions?: string[];
    }
  | { type: 'form'; fields: string[]; submit?: string }
  | {
      type: 'figure';
      source: string;
      label: string;
      value?: string;
      aggregate?: 'latest' | 'first' | 'sum' | 'count' | 'avg' | 'min' | 'max';
      unit?: string;
    }
  | { type: 'chart'; source: string; kind: 'bar' | 'line' | 'donut'; x: string; y: string }
  | { type: 'calendar'; source: string; date: string; title?: string }
  | { type: 'streak'; source: string; days: string; title?: string }
  | {
      type: 'timer';
      minutes?: number;
      minutesSetting?: string;
      log?: { date: string; minutes: string };
    }
  | { type: 'countdown'; source: string; date: string; title: string }
  | {
      type: 'status';
      source: string;
      title: string;
      state: string;
      detail?: string;
      actions?: string[];
    }
  | {
      type: 'cards';
      source: string;
      title: string;
      subtitle?: string;
      image?: string;
      actions?: string[];
    }
  | { type: 'section'; title: string; blocks: PageBlock[] }
  | { type: 'tabs'; tabs: { title: string; blocks: PageBlock[] }[] };

/** A whole page file. */
export interface PageFile {
  format: 1;
  id: string;
  name: string;
  icon: string;
  version: string;
  author: string;
  change: string;
  description?: string;
  /** A search field over the page's own entries. */
  search?: boolean;
  hosts?: string[];
  settings?: PageSetting[];
  fields?: PageField[];
  sources?: PageSource[];
  actions?: PageAction[];
  blocks: PageBlock[];
}

/** What a page asks for, each a sorted list of short codes. */
export interface PageAccess {
  reads: string[];
  hosts: string[];
  sends: string[];
  actions: string[];
}

export const PAGE_FORMAT: 1;
export const MAX_PAGE_CHARS: number;
export const MAX_IMAGE_CHARS: number;
export const SEARCHED_TYPES: string[];
export const DATE_WORDS: DateWord[];
export const DATA_KINDS: Record<DataKind, { label: string; fields: PageField[]; actions: string[] }>; // prettier-ignore
export function pickedKind(page: PageFile): DataKind | null;
export function pageFields(page: PageFile): PageField[];
export function resolvePage(page: PageFile, choice: string | null): PageFile;
export function publicHostProblem(host: unknown): string | null;
export function settingProblem(setting: PageSetting, value: unknown): string | null;
export function fieldProblem(field: PageField, value: unknown): string | null;
export function isImageData(value: unknown): boolean;
export function allBlocks(blocks: PageBlock[]): PageBlock[];
export function pageAccess(page: PageFile): PageAccess;
export function addedAccess(had: Partial<PageAccess> | null | undefined, wants: Partial<PageAccess> | null | undefined): PageAccess; // prettier-ignore
export function asksForSomething(access: PageAccess): boolean;
export function validatePage(file: unknown): { ok: true; page: PageFile } | { ok: false; errors: string[] }; // prettier-ignore
