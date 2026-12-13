import type { PhraseSettings } from "@sharadox/brand-generator-web-library/configuration/type";

/** A phrase read from its input: its item folders (`name`, `description/english`), its text and settings. */
export interface Phrase {
  folder: string[];
  /** The text as written in the input: title case, no full stop. */
  value: string;
  settings: PhraseSettings;
}
