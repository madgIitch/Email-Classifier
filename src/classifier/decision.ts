import type { Decision } from "../domain.ts";

const required = ["abstained", "destinationId", "confidence", "rationale"];

export function isConfidence(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 1;
}

export function decisionSchema(destinationIds: ReadonlySet<string>) {
  const abstention = { properties: { abstained: { const: true }, destinationId: { type: "null" } } };
  const classification = {
    properties: { abstained: { const: false }, destinationId: { enum: [...destinationIds] } },
  };

  return {
    type: "object",
    required: [...required],
    additionalProperties: false,
    properties: {
      abstained: { type: "boolean" },
      destinationId: { type: ["string", "null"] },
      confidence: { type: "number", minimum: 0, maximum: 1 },
      rationale: { type: "string", pattern: "\\S" },
    },
    oneOf: destinationIds.size ? [abstention, classification] : [abstention],
  };
}

export function parseDecision(value: unknown, destinationIds: ReadonlySet<string>): Decision | undefined {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return;
  const keys = Object.keys(value);
  if (keys.length !== required.length || !required.every((key) => keys.includes(key))) return;

  const { abstained, destinationId, confidence, rationale } = value as Record<string, unknown>;
  if (!isConfidence(confidence) || typeof rationale !== "string" || !rationale.trim()) return;

  if (abstained === true && destinationId === null) {
    return { abstained, destinationId, confidence, rationale };
  }
  if (abstained === false && typeof destinationId === "string" && destinationIds.has(destinationId)) {
    return { abstained, destinationId, confidence, rationale };
  }
}
