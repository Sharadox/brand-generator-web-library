/** How a brand library's generated files differ from its checksum list. */
export interface BrandCheck {
  /** Listed, but not there. */
  missing: string[];
  /** There, but with other bytes. */
  changed: string[];
  /** There, in a generated folder, but not listed. */
  unlisted: string[];
}
