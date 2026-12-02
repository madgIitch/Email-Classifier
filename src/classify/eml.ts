export interface ParsedEml {
  subject: string;
  body: string;
  /** Partes que no son texto (adjuntos, imágenes) y se ignoran. */
  ignoredAttachments: number;
  warnings: string[];
}

interface Part {
  headers: Map<string, string>;
  body: string;
}

const utf8 = (binary: string): string => Buffer.from(binary, "latin1").toString("utf8");

function splitMessage(raw: string): Part {
  const match = /\r?\n\r?\n/.exec(raw);
  const head = match ? raw.slice(0, match.index) : raw;
  const body = match ? raw.slice(match.index + match[0].length) : "";
  const headers = new Map<string, string>();
  for (const line of head.replace(/\r?\n[ \t]+/g, " ").split(/\r?\n/)) {
    const colon = line.indexOf(":");
    if (colon <= 0) continue;
    const name = line.slice(0, colon).trim().toLowerCase();
    if (!headers.has(name)) headers.set(name, line.slice(colon + 1).trim());
  }
  return { headers, body };
}

function params(value: string): { type: string; params: Map<string, string> } {
  const [type, ...rest] = value.split(";");
  const map = new Map<string, string>();
  for (const item of rest) {
    const equals = item.indexOf("=");
    if (equals <= 0) continue;
    map.set(item.slice(0, equals).trim().toLowerCase(), item.slice(equals + 1).trim().replace(/^"|"$/g, ""));
  }
  return { type: type.trim().toLowerCase(), params: map };
}

function decodeBytes(bytes: Buffer, charset: string | undefined, warnings: string[]): string {
  const label = (charset ?? "utf-8").toLowerCase();
  try {
    return new TextDecoder(label).decode(bytes);
  } catch {
    warnings.push(`Charset desconocido "${label}": se usó utf-8`);
    return bytes.toString("utf8");
  }
}

function quotedPrintable(text: string): Buffer {
  const joined = text.replace(/=\r?\n/g, "");
  const bytes: number[] = [];
  for (let index = 0; index < joined.length; index++) {
    const hex = joined.slice(index + 1, index + 3);
    if (joined[index] === "=" && /^[0-9A-Fa-f]{2}$/.test(hex)) {
      bytes.push(parseInt(hex, 16));
      index += 2;
    } else {
      bytes.push(joined.charCodeAt(index) & 0xff);
    }
  }
  return Buffer.from(bytes);
}

function decodeBody(part: Part, charset: string | undefined, warnings: string[]): string {
  const encoding = (part.headers.get("content-transfer-encoding") ?? "7bit").toLowerCase();
  const bytes = encoding === "base64"
    ? Buffer.from(part.body.replace(/\s+/g, ""), "base64")
    : encoding === "quoted-printable" ? quotedPrintable(part.body) : Buffer.from(part.body, "latin1");
  return decodeBytes(bytes, charset, warnings);
}

/** Decodifica palabras codificadas RFC 2047 (`=?charset?B|Q?texto?=`). */
export function decodeHeader(value: string): string {
  const joined = value.replace(/(\?=)\s+(?==\?)/g, "$1");
  const warnings: string[] = [];
  if (!/=\?[^?]+\?[bBqQ]\?[^?]*\?=/.test(joined)) return utf8(joined);
  return joined.replace(/=\?([^?]+)\?([bBqQ])\?([^?]*)\?=/g, (_whole, charset: string, kind: string, data: string) => {
    const bytes = kind.toUpperCase() === "B" ? Buffer.from(data, "base64") : quotedPrintable(data.replace(/_/g, " "));
    return decodeBytes(bytes, charset, warnings);
  });
}

export function stripHtml(html: string): string {
  return html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<br\s*\/?>|<\/p>|<\/div>|<\/li>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, "\"").replace(/&#39;/g, "'").replace(/&amp;/g, "&")
    .replace(/[ \t]+/g, " ").replace(/ ?\n ?/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

function splitMultipart(body: string, boundary: string): Part[] {
  const marker = `--${boundary}`;
  const parts: Part[] = [];
  let current: string[] | undefined;
  for (const line of body.split(/\r?\n/)) {
    if (line === `${marker}--`) break;
    if (line === marker) {
      if (current) parts.push(splitMessage(current.join("\n")));
      current = [];
    } else if (current) {
      current.push(line);
    }
  }
  if (current?.length) parts.push(splitMessage(current.join("\n")));
  return parts;
}

interface Collected {
  plain?: string;
  html?: string;
  attachments: number;
}

function collect(part: Part, out: Collected, warnings: string[]): void {
  const { type, params: contentParams } = params(part.headers.get("content-type") ?? "text/plain");
  const disposition = (part.headers.get("content-disposition") ?? "").toLowerCase();
  const isAttachment = disposition.startsWith("attachment") || /filename=/.test(disposition);

  if (type.startsWith("multipart/")) {
    const boundary = contentParams.get("boundary");
    if (!boundary) {
      warnings.push("Multipart sin boundary: se ignoró");
      return;
    }
    for (const child of splitMultipart(part.body, boundary)) collect(child, out, warnings);
    return;
  }
  if (isAttachment || !(type === "text/plain" || type === "text/html")) {
    out.attachments++;
    return;
  }
  const text = decodeBody(part, contentParams.get("charset"), warnings);
  if (type === "text/plain") out.plain ??= text;
  else out.html ??= text;
}

/** Extrae asunto y cuerpo de texto de un `.eml` (contenido binario leído como `latin1`). */
export function parseEml(content: Buffer | string): ParsedEml {
  const raw = typeof content === "string" ? content : content.toString("latin1");
  const message = splitMessage(raw);
  const warnings: string[] = [];
  const out: Collected = { attachments: 0 };
  collect(message, out, warnings);
  const body = (out.plain ?? (out.html !== undefined ? stripHtml(out.html) : "")).trim();
  return { subject: decodeHeader(message.headers.get("subject") ?? "").trim(), body, ignoredAttachments: out.attachments, warnings };
}
