import type { PhraseLine, PhraseSettings } from "@sharadox/brand-generator-web-library/configuration/type";

/** A phrase read from its input: its item folders (`name`, `description/english`), its text and settings. */
export interface Phrase {
  folder: string[];
  /** The text as written in the input: title case, no full stop (a multi-line phrase's lines joined by newlines). */
  value: string;
  settings: PhraseSettings;
  /** A multi-line phrase's lines, each with its style (other phrases' lines resolved). */
  lines?: PhraseLineText[];
}

/** One line of a multi-line phrase: its text and its style (without `phrase`). */
export interface PhraseLineText {
  text: string;
  style: Omit<PhraseLine, "phrase">;
}
