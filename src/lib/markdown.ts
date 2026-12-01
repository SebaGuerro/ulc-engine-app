// Markdown → HTML for engine documents. Raw HTML in the source is escaped and only http(s)/mailto links are kept,
// so a document can never inject scripts into the workspace.
import "server-only";
import { Marked } from "marked";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const md = new Marked({ gfm: true, breaks: false });
md.use({
  renderer: {
    html({ text }) { return esc(text); },
    link({ href, tokens }) {
      const label = this.parser.parseInline(tokens);
      return /^(https?:|mailto:)/i.test(href) ? `<a href="${esc(href)}" target="_blank" rel="noopener noreferrer nofollow">${label}</a>` : label;
    },
    image({ text }) { return esc(text || ""); },
  },
});

export const renderMarkdown = (src: string) => md.parse(src, { async: false }) as string;
