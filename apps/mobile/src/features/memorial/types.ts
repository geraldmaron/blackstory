/**
 * Memorial catalog types for native mobile — names-forward remembrance ledger.
 */
export type MemorialNameEntry = {
  /** Composite person identity key (`normalizedName|year|place`) preserving same-name victims. */
  readonly id?: string;
  readonly name: string;
  readonly year?: number;
  readonly placeLabel?: string;
  readonly alternateNote?: string;
  readonly entityId?: string;
  readonly locationLabel?: string;
  readonly lat?: number;
  readonly lng?: number;
  readonly locationPrecision?: string;
};

export type MemorialCatalogSnapshot = {
  readonly version: string;
  readonly generatedAt: string;
  readonly incompleteByDesign: boolean;
  readonly names: readonly MemorialNameEntry[];
};
