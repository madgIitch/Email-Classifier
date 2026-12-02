import assert from "node:assert/strict";
import { test } from "node:test";
import type { ClassificationProvider } from "../src/classifier/index.ts";
import { decodeHeader, parseEml, stripHtml } from "../src/classify/eml.ts";
import { classifyFiles, formatResult, parseClassifyConfig, summarize } from "../src/classify/run.ts";
import { ProviderRegistry } from "../src/eval/config.ts";

const eml = (lines: string[], eol = "\n") => Buffer.from(lines.join(eol), "latin1");

test("plain text with CRLF and a folded header", () => {
  const parsed = parseEml(eml(["From: a@b.c", "Subject: Hola", " mundo", "Content-Type: text/plain; charset=utf-8", "", "Primera línea", "segunda"], "\r\n"));
  assert.equal(parsed.subject, "Hola mundo");
  assert.match(parsed.body, /^Primera l/);
  assert.equal(parsed.ignoredAttachments, 0);
});

test("RFC 2047 subjects in B and Q, including adjacent words", () => {
  assert.equal(decodeHeader("=?UTF-8?B?RmFjdHVyYSBubyByZWNpYmlkYQ==?="), "Factura no recibida");
  assert.equal(decodeHeader("=?iso-8859-1?Q?Reclamaci=F3n_de_pago?="), "Reclamación de pago");
  assert.equal(decodeHeader("=?UTF-8?Q?Hola_?= =?UTF-8?Q?mundo?="), "Hola mundo");
  assert.equal(decodeHeader("Sin codificar"), "Sin codificar");
});

test("quoted-printable with accents in utf-8 and latin-1", () => {
  const utf = parseEml(eml(["Subject: x", "Content-Type: text/plain; charset=utf-8", "Content-Transfer-Encoding: quoted-printable", "", "Qu=C3=A9 tal, cobro=\nduplicado"]));
  assert.equal(utf.body, "Qué tal, cobroduplicado");
  const latin = parseEml(eml(["Subject: x", "Content-Type: text/plain; charset=iso-8859-1", "Content-Transfer-Encoding: quoted-printable", "", "Reclamaci=F3n"]));
  assert.equal(latin.body, "Reclamación");
});

test("base64 body and 8bit utf-8 body", () => {
  const b64 = parseEml(eml(["Subject: x", "Content-Type: text/plain; charset=utf-8", "Content-Transfer-Encoding: base64", "", Buffer.from("Contraseña olvidada", "utf8").toString("base64")]));
  assert.equal(b64.body, "Contraseña olvidada");
  const eight = parseEml(Buffer.concat([Buffer.from("Subject: Cañón\nContent-Type: text/plain; charset=utf-8\nContent-Transfer-Encoding: 8bit\n\n"), Buffer.from("Más información")]));
  assert.equal(eight.subject, "Cañón");
  assert.equal(eight.body, "Más información");
});

test("multipart: first text/plain wins and attachments are counted and ignored", () => {
  const parsed = parseEml(eml([
    "Subject: Con adjunto", "Content-Type: multipart/mixed; boundary=\"XX\"", "",
    "--XX", "Content-Type: multipart/alternative; boundary=YY", "",
    "--YY", "Content-Type: text/plain; charset=utf-8", "", "Texto plano", "--YY", "Content-Type: text/html", "", "<p>HTML</p>", "--YY--",
    "--XX", "Content-Type: image/png", "Content-Disposition: attachment; filename=a.png", "Content-Transfer-Encoding: base64", "", "iVBORw0KGgo=",
    "--XX--",
  ]));
  assert.equal(parsed.body, "Texto plano");
  assert.equal(parsed.ignoredAttachments, 1);
});

test("HTML-only mail is reduced to text", () => {
  const parsed = parseEml(eml(["Subject: h", "Content-Type: text/html; charset=utf-8", "", "<html><style>p{}</style><body><p>Hola&nbsp;<b>equipo</b></p><p>Pago &amp; factura</p></body></html>"]));
  assert.equal(parsed.body, "Hola equipo\nPago & factura");
  assert.equal(stripHtml("<script>x()</script>ok"), "ok");
});

test("unknown charset falls back to utf-8 with a warning; broken multipart does not throw", () => {
  const unknown = parseEml(eml(["Subject: x", "Content-Type: text/plain; charset=klingon", "", "hola"]));
  assert.equal(unknown.body, "hola");
  assert.match(unknown.warnings[0], /klingon/);
  const broken = parseEml(eml(["Subject: x", "Content-Type: multipart/mixed", "", "nada"]));
  assert.equal(broken.body, "");
  assert.equal(broken.warnings.length, 1);
  assert.deepEqual(parseEml(Buffer.alloc(0)), { subject: "", body: "", ignoredAttachments: 0, warnings: [] });
});

const taxonomy = { destinations: [{ id: "billing", label: "Billing" }, { id: "tech", label: "Tech" }] };
const config = parseClassifyConfig({ provider: { kind: "fake", config: {} }, taxonomy: "x.json", threshold: 0.4 });

function registry(decide: (subject: string) => unknown): ProviderRegistry {
  return new ProviderRegistry().register("fake", (): ClassificationProvider => ({ decide: async ({ email }) => decide(email.subject) }));
}
const files: Record<string, Buffer> = {
  "ok.eml": eml(["Subject: Cobro duplicado", "", "Me han cobrado dos veces SECRETO-CUERPO"]),
  "low.eml": eml(["Subject: Dudoso", "", "algo"]),
  "blank.eml": eml(["From: a@b.c", "", ""]),
  "down.eml": eml(["Subject: caida", "", "x"]),
  "att.eml": eml(["Subject: adjunto", "Content-Type: multipart/mixed; boundary=B", "", "--B", "Content-Type: text/plain", "", "hola", "--B", "Content-Type: application/pdf", "", "x", "--B--"]),
};
const read = async (file: string): Promise<Buffer> => {
  const content = files[file];
  if (!content) throw new Error("ENOENT: no existe");
  return content;
};

test("classifyFiles: decision, low-confidence abstention, blank mail, missing file and server down do not stop the rest", async () => {
  const reg = registry((subject) => {
    if (subject === "caida") throw new Error("fetch failed");
    return { abstained: false, destinationId: "billing", confidence: subject === "Dudoso" ? 0.2 : 0.9, rationale: "razón" };
  });
  const results = await classifyFiles({ files: ["ok.eml", "low.eml", "blank.eml", "missing.eml", "down.eml", "att.eml"], config, taxonomy, registry: reg, read });
  const [ok, low, blank, missing, down, att] = results;
  assert.deepEqual([ok.destinationId, ok.abstained, ok.confidence], ["billing", false, 0.9]);
  assert.equal(low.abstained, true);
  assert.equal(blank.abstained, true);
  assert.match(missing.error ?? "", /No se pudo leer el correo/);
  assert.match(down.error ?? "", /ollama serve/);
  assert.equal(att.ignoredAttachments, 1);
  assert.equal(summarize(results), "Total 6: 2 clasificados, 2 abstenciones, 2 errores.");
});

test("--threshold overrides the config threshold", async () => {
  const reg = registry(() => ({ abstained: false, destinationId: "tech", confidence: 0.5, rationale: "r" }));
  const [low] = await classifyFiles({ files: ["ok.eml"], config, threshold: 0.6, taxonomy, registry: reg, read });
  const [high] = await classifyFiles({ files: ["ok.eml"], config, threshold: 0.3, taxonomy, registry: reg, read });
  assert.equal(low.abstained, true);
  assert.equal(high.destinationId, "tech");
});

test("output never contains the body; --json is one valid object per mail; subject is cut to 80", async () => {
  const long = eml([`Subject: ${"A".repeat(200)}`, "", "SECRETO-CUERPO"]);
  const reg = registry(() => ({ abstained: false, destinationId: "billing", confidence: 0.9, rationale: "razón" }));
  const results = await classifyFiles({ files: ["long.eml", "ok.eml"], config, taxonomy, registry: reg, read: async (f) => (f === "long.eml" ? long : read(f)) });
  for (const result of results) {
    for (const json of [true, false]) {
      const text = formatResult(result, json);
      assert.ok(!text.includes("SECRETO-CUERPO"));
      if (json) assert.equal((JSON.parse(text) as { file: string }).file, result.file);
    }
  }
  assert.equal(results[0].subject?.length, 80);
  assert.match(formatResult(results[1], false), /ok\.eml → billing \(confianza 0\.90/);
});

test("parseClassifyConfig validates its fields and defaults the threshold to 0.4", () => {
  assert.equal(parseClassifyConfig({ provider: { kind: "k" }, taxonomy: "t.json" }).threshold, 0.4);
  assert.throws(() => parseClassifyConfig({ taxonomy: "t.json" }), TypeError);
  assert.throws(() => parseClassifyConfig({ provider: { kind: "k" } }), TypeError);
  assert.throws(() => parseClassifyConfig({ provider: { kind: "k" }, taxonomy: "t", threshold: 2 }), RangeError);
});
