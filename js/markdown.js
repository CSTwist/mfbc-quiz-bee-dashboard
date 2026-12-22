/**
 * Zero-dependency, XSS-safe Markdown-to-HTML renderer tailored for the
 * Keswick 26' KJV Study Guides (headings, GFM tables, blockquotes, lists,
 * inline formatting, and collapsible KJV Answer Keys).
 */

function escapeHtml(str) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function slugify(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function renderInline(raw) {
  const escaped = escapeHtml(raw);
  // Protect inline code spans first
  const codeSpans = [];
  let text = escaped.replace(/`([^`]+)`/g, (_, code) => {
    const idx = codeSpans.push(`<code>${code}</code>`) - 1;
    return `\u0000CODE${idx}\u0000`;
  });

  // Bold + italic
  text = text.replace(/\*\*\*([^*]+)\*\*\*/g, "<strong><em>$1</em></strong>");
  // Bold
  text = text.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  // Italic
  text = text.replace(/(^|[^*])\*([^*]+)\*(?!\*)/g, "$1<em>$2</em>");

  // Restore code spans
  text = text.replace(/\u0000CODE(\d+)\u0000/g, (_, i) => codeSpans[Number(i)]);
  return text;
}

function getScriptureChapterKey(title) {
  const bookCodes = {
    Galatians: "GAL",
    Ephesians: "EPH",
    Philippians: "PHP",
    Colossians: "COL"
  };
  const m = title.match(/^(Galatians|Ephesians|Philippians|Colossians)\s+Chapters?\s+(\d+)/i);
  if (!m) return null;
  const bookKey = Object.keys(bookCodes).find((k) => k.toLowerCase() === m[1].toLowerCase());
  return bookKey ? `${bookCodes[bookKey]}:${Number(m[2])}` : null;
}

export function renderInlineMarkdown(raw) {
  return renderInline(raw);
}

function isTableSeparator(line) {
  return /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(line);
}

function splitTableRow(line) {
  let trimmed = line.trim();
  if (trimmed.startsWith("|")) trimmed = trimmed.slice(1);
  if (trimmed.endsWith("|")) trimmed = trimmed.slice(0, -1);
  return trimmed.split("|").map((cell) => cell.trim());
}

function renderBlocks(lines) {
  const out = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Blank line
    if (!line.trim()) {
      i++;
      continue;
    }

    // Horizontal rule
    if (/^\s*---+\s*$/.test(line)) {
      out.push("<hr>");
      i++;
      continue;
    }

    // Chapter / section spread: ### Title + Narrative + #### Facts to Know
    const h3Match = line.match(/^###\s+(.+)$/);
    if (h3Match) {
      let endIdx = i + 1;
      let factsIdx = -1;
      while (endIdx < lines.length) {
        const probe = lines[endIdx];
        if (/^\s*---+\s*$/.test(probe) || /^#{1,3}\s+/.test(probe)) {
          break;
        }
        if (factsIdx === -1 && /^####\s+Facts to Know\s*$/i.test(probe.trim())) {
          factsIdx = endIdx;
        }
        endIdx++;
      }

      if (factsIdx !== -1) {
        const title = h3Match[1].trim();
        const id = slugify(title);
        const chapterKey = getScriptureChapterKey(title);
        const readBtnHtml = chapterKey
          ? `<button type="button" class="chapter-read-btn" data-open-scripture="${chapterKey}">Read Chapter →</button>`
          : "";
        const narrativeHtml = renderBlocks(lines.slice(i + 1, factsIdx));
        const factsHtml = renderBlocks(lines.slice(factsIdx + 1, endIdx));
        out.push(
          `<section class="chapter-spread" aria-labelledby="${id}">` +
            `<div class="chapter-spread-head">` +
              `<h3 id="${id}" class="chapter-spread-title">${renderInline(title)}</h3>` +
              `${readBtnHtml}` +
            `</div>` +
            `<div class="chapter-spread-grid">` +
              `<div class="chapter-narrative">${narrativeHtml}</div>` +
              `<aside class="chapter-facts" aria-label="Facts to know for ${escapeHtml(title)}">` +
                `<h4 class="chapter-facts-heading">Facts to Know</h4>` +
                `${factsHtml}` +
              `</aside>` +
            `</div>` +
          `</section>`
        );
        i = endIdx;
        continue;
      }
    }

    // Headings
    const headingMatch = line.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const content = headingMatch[2].trim();
      const id = slugify(content);
      out.push(`<h${level} id="${id}">${renderInline(content)}</h${level}>`);
      i++;
      continue;
    }

    // Blockquotes (multi-line)
    if (/^\s*>\s?/.test(line)) {
      const quoteLines = [];
      while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
        quoteLines.push(lines[i].replace(/^\s*>\s?/, ""));
        i++;
      }
      const inner = quoteLines.map((l) => renderInline(l)).join("<br>");
      out.push(`<blockquote><p>${inner}</p></blockquote>`);
      continue;
    }

    // GFM Tables
    if (line.includes("|") && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      const headers = splitTableRow(line);
      const alignments = splitTableRow(lines[i + 1]).map((sep) => {
        if (sep.startsWith(":") && sep.endsWith(":")) return "center";
        if (sep.endsWith(":")) return "right";
        return "left";
      });
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].trim() && lines[i].includes("|")) {
        rows.push(splitTableRow(lines[i]));
        i++;
      }
      const thead = headers
        .map((h, idx) => `<th style="text-align:${alignments[idx] || "left"}">${renderInline(h)}</th>`)
        .join("");
      const tbody = rows
        .map((r) => {
          const cells = headers
            .map((_, idx) => `<td style="text-align:${alignments[idx] || "left"}">${renderInline(r[idx] || "")}</td>`)
            .join("");
          return `<tr>${cells}</tr>`;
        })
        .join("");
      out.push(`<div class="table-wrap"><table><thead><tr>${thead}</tr></thead><tbody>${tbody}</tbody></table></div>`);
      continue;
    }

    // Unordered lists (including nested indented items & checkboxes)
    if (/^\s*[\*\-]\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*[\*\-]\s+/.test(lines[i])) {
        const match = lines[i].match(/^(\s*)[\*\-]\s+(.+)$/);
        const indent = match[1].length;
        let itemText = match[2];
        const isNested = indent >= 2;
        itemText = itemText
          .replace(/^\[ \]\s*/, '<span class="md-check" aria-hidden="true">☐</span> ')
          .replace(/^\[x\]\s*/i, '<span class="md-check checked" aria-hidden="true">☑</span> ');
        items.push(`<li${isNested ? ' class="nested-li"' : ""}>${renderInline(itemText)}</li>`);
        i++;
      }
      out.push(`<ul>${items.join("")}</ul>`);
      continue;
    }

    // Ordered lists
    if (/^\s*\d+\.\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        const match = lines[i].match(/^\s*\d+\.\s+(.+)$/);
        items.push(`<li>${renderInline(match[1])}</li>`);
        i++;
      }
      out.push(`<ol>${items.join("")}</ol>`);
      continue;
    }

    // Paragraph (collect consecutive plain lines)
    const paraLines = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^\s*---+\s*$/.test(lines[i]) &&
      !/^#{1,4}\s+/.test(lines[i]) &&
      !/^\s*>\s?/.test(lines[i]) &&
      !/^\s*[\*\-]\s+/.test(lines[i]) &&
      !/^\s*\d+\.\s+/.test(lines[i]) &&
      !(lines[i].includes("|") && i + 1 < lines.length && isTableSeparator(lines[i + 1]))
    ) {
      paraLines.push(lines[i]);
      i++;
    }
    out.push(`<p>${paraLines.map((l) => renderInline(l)).join("<br>")}</p>`);
  }

  return out.join("\n");
}

/**
 * Renders Markdown to HTML and automatically wraps any `### KJV Answer Key`
 * section in an accessible collapsible <details class="answer-key"> block.
 */
export function renderMarkdown(markdownText) {
  const lines = (markdownText || "").replace(/\r\n/g, "\n").split("\n");
  const answerIdx = lines.findIndex((l) => /^###\s+KJV Answer Key\s*$/i.test(l.trim()));

  if (answerIdx === -1) {
    return renderBlocks(lines);
  }

  // Find where the Answer Key ends (next `---` or `## ` heading)
  let endIdx = lines.length;
  for (let j = answerIdx + 1; j < lines.length; j++) {
    if (/^\s*---+\s*$/.test(lines[j]) || /^##\s+/.test(lines[j])) {
      endIdx = j;
      break;
    }
  }

  const beforeHtml = renderBlocks(lines.slice(0, answerIdx));
  const answerBodyHtml = renderBlocks(lines.slice(answerIdx + 1, endIdx));
  const afterHtml = renderBlocks(lines.slice(endIdx));

  return [
    beforeHtml,
    `<details class="answer-key"><summary>Show / Hide KJV Answer Key (Self-Test)</summary><div class="answer-key-body">${answerBodyHtml}</div></details>`,
    afterHtml
  ].join("\n");
}
