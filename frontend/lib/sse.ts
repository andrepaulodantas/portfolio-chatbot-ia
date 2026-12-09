export type SseEvent = {
  event: string;
  data: unknown;
};

export function parseSseEvent(block: string): SseEvent {
  let event = "message";
  const dataLines: string[] = [];
  for (const line of block.split(/\n/)) {
    if (line.startsWith("event:")) {
      event = line.slice(6).trim();
    } else if (line.startsWith("data:")) {
      const value = line.slice(5);
      dataLines.push(value.startsWith(" ") ? value.slice(1) : value);
    }
  }
  const raw = dataLines.join("\n");
  return { event, data: decodeData(raw) };
}

export function consumeSseBuffer(
  buffer: string,
  onEvent: (event: SseEvent) => void,
): string {
  const parts = buffer.split(/\n\n/);
  const rest = parts.pop() ?? "";
  for (const part of parts) {
    if (part.trim() === "") continue;
    onEvent(parseSseEvent(part));
  }
  return rest;
}

function decodeData(raw: string): unknown {
  const trimmed = raw.trim();
  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    try {
      return JSON.parse(trimmed);
    } catch {
      return raw;
    }
  }
  return raw;
}

export function isSource(value: unknown): value is {
  id: string;
  title: string;
  source: string;
  score: number;
  excerpt: string;
} {
  if (typeof value !== "object" || value === null) return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.id === "string" &&
    typeof record.title === "string" &&
    typeof record.source === "string" &&
    typeof record.score === "number" &&
    typeof record.excerpt === "string"
  );
}
