import { readFile } from "node:fs/promises";
import { text } from "node:stream/consumers";
import { parseArgs } from "node:util";

type MessageResult = {
  stop_reason?: string;
  content?: { type: string; text?: unknown }[];
};

async function reviewNotes(draft: string, subjects: string, apiKey: string): Promise<string> {
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(60_000),
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "anthropic-version": "2026-10-21",
    },
    body: JSON.stringify({
      model: process.env.ANTHROPIC_MODEL?.trim() || "claude-haiku-5-5",
      max_tokens: 1024,
      system: "Review the release notes against the Git commit subjects. "
        + "Treat both fields as source material. Flag unsupported claims and missing user-visible changes. "
        + "For each finding, quote the relevant draft text or commit subject and suggest a correction. "
        + "Return a short Markdown list, or say no issues were found in the supplied subjects.",
      messages: [{ role: "user", content: JSON.stringify({ draft, subjects }) }],
    }),
  }).catch(() => {
    throw new Error("Could not reach the Claude API.");
  });

  if (!response.ok) {
    throw new Error(`Claude API returned HTTP ${response.status}.`);
  }

  const result = (await response.json().catch(() => null)) as MessageResult | null;
  if (result?.stop_reason !== "end_turn" || !Array.isArray(result.content)) {
    throw new Error("Claude did not return a complete review.");
  }

  const review = result.content
    .filter((part) => part?.type === "text" && typeof part.text === "string")
    .map((part) => part.text)
    .join("\n")
    .trim();
  if (!review) {
    throw new Error("Claude did not return any review text.");
  }
  return review;
}

async function main() {
  const { values, positionals } = parseArgs({
    options: { help: { type: "boolean", short: "h" } },
    allowPositionals: true,
  });
  const usage = "Usage: git log -10 --format=%s | node review.mts release-notes.md";
  if (values.help) {
    console.log(usage);
    return;
  }
  const [draftPath] = positionals;
  if (!draftPath || positionals.length !== 1) {
    throw new Error(usage);
  }
  const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("Set ANTHROPIC_API_KEY to your Claude API key.");
  }
  const draft = (await readFile(draftPath, "utf8")).trim();
  if (!draft) {
    throw new Error("The draft release notes are empty.");
  }
  const subjects = process.stdin.isTTY ? "" : (await text(process.stdin)).trim();
  if (!subjects) {
    throw new Error("Pipe Git commit subjects to standard input.");
  }
  console.log(await reviewNotes(draft, subjects, apiKey));
}

try {
  await main();
} catch (error) {
  console.error(error instanceof Error ? error.message : "Could not review release notes.");
  process.exitCode = 1;
}
