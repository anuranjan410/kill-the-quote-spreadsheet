export type DocFormat = "xlsx" | "docx" | "eml" | "pdf" | "image" | "text";

export interface LocatorUnit {
  locator: string; // "Quotation!G9", "P12", "line 8", "page 2"
  text: string;
  formula?: string;
  cached?: number;
  computed?: number | null;
}

export interface FormulaMismatch {
  locator: string; // sheet!cell
  sheet: string;
  row: number;
  formula: string;
  cached: number;
  computed: number;
}

export interface Attachment {
  filename: string;
  mime: string;
  bytes: Buffer;
}

export interface ParsedDocument {
  format: DocFormat;
  /** Locator-annotated text sent to the model (empty for pdf/image, which go natively). */
  text: string;
  units: LocatorUnit[];
  formulaMismatches: FormulaMismatch[];
  attachments: Attachment[];
  meta: Record<string, string>;
}
