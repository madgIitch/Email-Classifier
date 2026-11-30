export interface EmailAttachment {
  filename: string;
  mimeType: string;
}

export interface Email {
  subject: string;
  body: string;
  attachments?: readonly EmailAttachment[];
}

export interface Destination {
  id: string;
  label: string;
}

export interface Taxonomy {
  destinations: readonly Destination[];
}

interface DecisionDetails {
  /** Finite confidence in the inclusive range [0, 1]. */
  confidence: number;
  rationale: string;
}

export type Decision = DecisionDetails & (
  | { abstained: false; destinationId: string }
  | { abstained: true; destinationId: null }
);
