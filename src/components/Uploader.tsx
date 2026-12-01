"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { upload } from "@vercel/blob/client";
import { registerMaterial } from "@/lib/actions";

const ACCEPT = ".pdf,.pptx,.docx,.xlsx,.txt,.md,.csv,.png,.jpg,.jpeg";

export function Uploader({ slug, clientId }: { slug: string; clientId: string }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function send(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    try {
      for (const [i, file] of [...files].entries()) {
        if (file.size > 50 * 1024 * 1024) throw new Error(`${file.name} is over 50 MB.`);
        const safe = file.name.replace(/[^A-Za-z0-9._-]+/g, "_").slice(-120);
        const blob = await upload(`clients/${clientId}/materials/${safe}`, file, {
          access: "private", handleUploadUrl: "/api/upload", multipart: file.size > 8 * 1024 * 1024,
          onUploadProgress: ({ percentage }) => setStatus(`Uploading ${file.name} (${i + 1}/${files.length}): ${Math.round(percentage)}%`),
        });
        await registerMaterial(slug, { pathname: blob.pathname, filename: file.name });
      }
      setStatus(`Uploaded ${files.length} ${files.length === 1 ? "file" : "files"}.`);
      router.refresh();
    } catch (e) {
      setStatus(e instanceof Error ? `Upload failed: ${e.message}` : "Upload failed.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div className="uploader">
      <label className="btn">
        {busy ? "Uploading…" : "Upload documents"}
        <input ref={input} type="file" multiple accept={ACCEPT} hidden disabled={busy} onChange={(e) => send(e.target.files)} />
      </label>
      <span className="hint">Deck, one-pager, financials, notes. PDF, PowerPoint, Word, Excel, text or images, up to 50 MB each.</span>
      {status && <p className="hint" role="status">{status}</p>}
    </div>
  );
}
