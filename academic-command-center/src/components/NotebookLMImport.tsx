"use client";

import { useState } from "react";

type ImportResult = { ok: true } | { error: string };

export function NotebookLMImport({
  title,
  prompt,
  placeholder,
  onImport,
}: {
  title: string;
  prompt: string;
  placeholder: string;
  onImport: (jsonText: string) => Promise<ImportResult>;
}) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [jsonText, setJsonText] = useState("");
  const [status, setStatus] = useState<"idle" | "pending" | "error">("idle");
  const [error, setError] = useState<string | null>(null);

  async function handleCopy() {
    await navigator.clipboard.writeText(prompt);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  async function handleImport() {
    setStatus("pending");
    setError(null);
    const result = await onImport(jsonText);
    if ("error" in result) {
      setStatus("error");
      setError(result.error);
      return;
    }
    setStatus("idle");
    setJsonText("");
    setOpen(false);
  }

  return (
    <div className="border border-surface-variant rounded-lg overflow-hidden">
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between px-4 py-2.5 bg-surface-container-low text-left"
      >
        <span className="text-xs font-label uppercase tracking-wide text-on-surface-variant flex items-center gap-2">
          <span className="material-symbols-outlined text-[16px]">smart_toy</span>
          {title}
        </span>
        <span className="material-symbols-outlined text-on-surface-variant text-[18px]">
          {open ? "expand_less" : "expand_more"}
        </span>
      </button>

      {open && (
        <div className="p-4 flex flex-col gap-3 bg-surface-container-lowest">
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-label text-on-surface-variant">
                1. Copy this into your NotebookLM chat
              </span>
              <button
                onClick={handleCopy}
                className="text-xs font-label text-primary hover:opacity-70"
              >
                {copied ? "Copied" : "Copy prompt"}
              </button>
            </div>
            <pre className="text-xs font-mono whitespace-pre-wrap bg-surface-container-low border border-surface-variant rounded p-3 max-h-40 overflow-y-auto text-on-surface-variant">
              {prompt}
            </pre>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-label text-on-surface-variant">
              2. Paste NotebookLM&apos;s JSON response here
            </span>
            <textarea
              value={jsonText}
              onChange={(e) => setJsonText(e.target.value)}
              placeholder={placeholder}
              rows={6}
              className="bg-surface-container-low border border-surface-variant rounded px-2 py-1.5 text-xs font-mono focus:border-primary focus:outline-none"
            />
          </div>

          {error && <p className="text-xs font-label text-danger">{error}</p>}

          <button
            onClick={handleImport}
            disabled={!jsonText.trim() || status === "pending"}
            className="self-start text-sm font-label text-on-primary bg-primary px-4 py-2 rounded-lg hover:opacity-90 transition-colors disabled:opacity-40"
          >
            {status === "pending" ? "Importing…" : "Import"}
          </button>
        </div>
      )}
    </div>
  );
}
