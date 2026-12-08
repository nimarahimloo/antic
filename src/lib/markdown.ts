/**
 * HTML-to-Markdown conversion for Markdown for Agents content negotiation.
 *
 * Converts server-rendered HTML into a clean Markdown document suitable for
 * AI agent consumption. Non-content elements (navigation, footer, scripts,
 * styles, etc.) are stripped. YAML frontmatter is emitted from <meta> tags
 * and JSON-LD is preserved as a fenced code block at the end.
 */

// Elements that are always stripped during pre-processing.
const STRIP_ELEMENTS = new Set([
  "script",
  "style",
  "noscript",
  "nav",
  "footer",
  "header",
  "svg",
  "canvas",
]);

// Void (self-closing) HTML elements.
const VOID_ELEMENTS = new Set([
  "area",
  "base",
  "br",
  "col",
  "embed",
  "hr",
  "img",
  "input",
  "link",
  "meta",
  "param",
  "source",
  "track",
  "wbr",
]);

export interface MarkdownOptions {
  url?: string;
  baseUrl?: string;
}

export function htmlToMarkdown(html: string, options: MarkdownOptions = {}): string {
  const { baseUrl = "" } = options;

  const doc = parseHtml(html);

  // --- YAML frontmatter from <meta> tags ---
  const frontmatter = extractFrontmatter(doc);

  // --- Body markdown ---
  const body = nodeToMarkdown(doc.body, { baseUrl, listDepth: 0 });

  // --- JSON-LD ---
  const jsonLd = extractJsonLd(doc);

  let output = "";

  if (frontmatter.length > 0) {
    output += `---\n${frontmatter}\n---\n\n`;
  }

  output += body.trimEnd() + "\n";

  if (jsonLd.length > 0) {
    output += `\n\`\`\`json\n${jsonLd}\n\`\`\`\n`;
  }

  return output;
}

/* ------------------------------------------------------------------ */
/*  Minimal HTML parser                                               */
/* ------------------------------------------------------------------ */

interface HtmlNode {
  tag: string;
  attrs: Record<string, string>;
  children: HtmlNode[];
  text: string;
  isVoid: boolean;
}

interface HtmlDoc {
  html: HtmlNode;
  head: HtmlNode;
  body: HtmlNode;
}

function parseHtml(html: string): HtmlDoc {
  const doc: HtmlDoc = {
    html: { tag: "html", attrs: {}, children: [], text: "", isVoid: false },
    head: { tag: "head", attrs: {}, children: [], text: "", isVoid: false },
    body: { tag: "body", attrs: {}, children: [], text: "", isVoid: false },
  };

  let pos = 0;
  const len = html.length;

  function skipWhitespace(): void {
    while (pos < len && /\s/.test(html[pos])) pos++;
  }

  function readTag(): {
    tag: string;
    attrs: Record<string, string>;
    isClosing: boolean;
    isVoid: boolean;
  } | null {
    if (pos >= len || html[pos] !== "<") return null;
    pos++; // skip <

    let isClosing = false;
    if (pos < len && html[pos] === "/") {
      isClosing = true;
      pos++;
    }

    skipWhitespace();

    let tag = "";
    while (pos < len && /[a-zA-Z0-9]/.test(html[pos])) {
      tag += html[pos];
      pos++;
    }
    tag = tag.toLowerCase();

    const attrs: Record<string, string> = {};
    while (pos < len && html[pos] !== ">" && html[pos] !== "/") {
      skipWhitespace();
      if (pos >= len || html[pos] === ">") break;

      let attrName = "";
      while (pos < len && /[^\s=/>]/.test(html[pos])) {
        attrName += html[pos];
        pos++;
      }
      attrName = attrName.toLowerCase();

      skipWhitespace();
      let attrValue = "";
      if (pos < len && html[pos] === "=") {
        pos++;
        skipWhitespace();
        let quote = "";
        if (pos < len && (html[pos] === '"' || html[pos] === "'")) {
          quote = html[pos];
          pos++;
        }
        while (
          pos < len &&
          (quote === "" ? html[pos] !== ">" && html[pos] !== "/" : html[pos] !== quote)
        ) {
          attrValue += html[pos];
          pos++;
        }
        if (quote && pos < len && html[pos] === quote) pos++;
      }
      attrs[attrName] = attrValue;
      skipWhitespace();
    }

    const isSelfClosing = pos < len && html[pos] === "/";
    if (isSelfClosing) pos++;
    if (pos < len && html[pos] === ">") pos++;

    return {
      tag,
      attrs,
      isClosing,
      isVoid: VOID_ELEMENTS.has(tag) || isSelfClosing,
    };
  }

  function readText(): string {
    let text = "";
    while (pos < len && html[pos] !== "<") {
      text += html[pos];
      pos++;
    }
    return text;
  }

  function parseNode(parent: HtmlNode): void {
    while (pos < len) {
      skipWhitespace();
      if (pos >= len) break;

      if (html[pos] === "<") {
        const tagInfo = readTag();
        if (!tagInfo) break;

        if (tagInfo.isClosing) {
          return;
        }

        const child: HtmlNode = {
          tag: tagInfo.tag,
          attrs: tagInfo.attrs,
          children: [],
          text: "",
          isVoid: tagInfo.isVoid,
        };

        if (!tagInfo.isVoid) {
          parseNode(child);
        }

        parent.children.push(child);
      } else {
        const text = readText();
        if (text.length > 0) {
          parent.children.push({
            tag: "#text",
            attrs: {},
            children: [],
            text,
            isVoid: false,
          });
        }
      }
    }
  }

  parseNode(doc.html);
  return doc;
}

/* ------------------------------------------------------------------ */
/*  Frontmatter extraction                                            */
/* ------------------------------------------------------------------ */

function extractFrontmatter(doc: HtmlDoc): string {
  const meta = getMetaTags(doc.head);
  const lines: string[] = [];

  // Standard <meta name> takes priority over <meta property="og:">.
  const title = meta["title"] ?? meta["og:title"];
  const description = meta["description"] ?? meta["og:description"];
  const image = meta["og:image"];

  if (title) lines.push(`title: ${escapeYaml(title)}`);
  if (description) lines.push(`description: ${escapeYaml(description)}`);
  if (image) lines.push(`image: ${escapeYaml(image)}`);

  return lines.join("\n");
}

function getMetaTags(head: HtmlNode): Record<string, string> {
  const meta: Record<string, string> = {};

  function walk(node: HtmlNode): void {
    if (node.tag === "meta") {
      const name = node.attrs["name"];
      const property = node.attrs["property"];
      const content = node.attrs["content"];
      if (!content) return;

      if (name) {
        // Standard <meta name="..."> always takes priority
        if (!(name in meta)) {
          meta[name] = content;
        }
      } else if (property && property.startsWith("og:")) {
        const key = property; // e.g. "og:title"
        // Only set if no standard name equivalent exists
        const standardKey = key.slice(3); // "title"
        if (!(standardKey in meta) && !(key in meta)) {
          meta[key] = content;
        }
      }
    }
    for (const child of node.children) walk(child);
  }

  walk(head);
  return meta;
}

function escapeYaml(value: string): string {
  if (/^[a-zA-Z0-9\s\-_.:]+$/.test(value)) return value;
  return `"${value.replace(/"/g, '\\"')}"`;
}

/* ------------------------------------------------------------------ */
/*  JSON-LD extraction                                                */
/* ------------------------------------------------------------------ */

function extractJsonLd(doc: HtmlDoc): string {
  const scripts: string[] = [];

  function walk(node: HtmlNode): void {
    if (
      node.tag === "script" &&
      node.attrs["type"]?.includes("application/ld+json")
    ) {
      const text = node.text.trim();
      if (text) scripts.push(text);
    }
    for (const child of node.children) walk(child);
  }

  walk(doc.html);
  return scripts.join("\n");
}

/* ------------------------------------------------------------------ */
/*  Node to Markdown                                                  */
/* ------------------------------------------------------------------ */

function nodeToMarkdown(
  node: HtmlNode,
  opts: { baseUrl: string; listDepth: number },
): string {
  if (node.tag === "#text") {
    return escapeText(node.text);
  }

  // Strip non-content elements
  if (STRIP_ELEMENTS.has(node.tag)) return "";

  // Void elements
  if (node.tag === "br") return "\n";
  if (node.tag === "hr") return "\n---\n";

  // Images
  if (node.tag === "img") {
    const src = resolveUrl(node.attrs["src"] || "", opts.baseUrl);
    const alt = escapeText(node.attrs["alt"] || "");
    return `![${alt}](${src})`;
  }

  // Links
  if (node.tag === "a") {
    const href = resolveUrl(node.attrs["href"] || "", opts.baseUrl);
    const inner = renderChildren(node, opts);
    if (!href || href === "#") return inner;
    return `[${inner}](${href})`;
  }

  // Headings
  const headingMatch = node.tag.match(/^h([1-6])$/);
  if (headingMatch) {
    const level = parseInt(headingMatch[1], 10);
    const inner = renderChildren(node, opts).trim();
    return `${"#".repeat(level)} ${inner}\n`;
  }

  // Paragraphs
  if (node.tag === "p") {
    const inner = renderChildren(node, opts).trim();
    return inner ? `\n${inner}\n` : "";
  }

  // Lists
  if (node.tag === "ul" || node.tag === "ol") {
    const items = node.children
      .filter((c) => c.tag === "li")
      .map((li, i) => {
        const marker = node.tag === "ol" ? `${i + 1}.` : "-";
        const indent = "  ".repeat(opts.listDepth);
        const inner = renderChildren(li, {
          ...opts,
          listDepth: opts.listDepth + 1,
        }).trim();
        return `${indent}${marker} ${inner}`;
      });
    return items.join("\n") + "\n";
  }

  if (node.tag === "li") {
    return renderChildren(node, opts);
  }

  // Blockquotes
  if (node.tag === "blockquote") {
    const inner = renderChildren(node, opts).trim();
    return (
      inner
        .split("\n")
        .map((line) => (line ? `> ${line}` : ">"))
        .join("\n") + "\n"
    );
  }

  // Code blocks
  if (node.tag === "pre") {
    let code = "";
    const codeChild = node.children.find((c) => c.tag === "code");
    if (codeChild) code = codeChild.text;
    const lang = codeChild?.attrs["class"]?.replace("language-", "") || "";
    return `\n\`\`\`${lang}\n${code}\n\`\`\`\n`;
  }

  // Tables (basic)
  if (node.tag === "table") {
    const rows: string[] = [];
    for (const child of node.children) {
      if (child.tag === "thead" || child.tag === "tbody") {
        for (const row of child.children) {
          if (row.tag === "tr") {
            const cells = row.children
              .filter((c) => c.tag === "td" || c.tag === "th")
              .map((c) => renderChildren(c, opts).trim());
            rows.push(`| ${cells.join(" | ")} |`);
          }
        }
      }
    }
    if (rows.length === 0) return "";
    const separator = `| ${rows[0].split("|").map(() => "---").join(" | ")} |`;
    return `\n${rows[0]}\n${separator}\n${rows.slice(1).join("\n")}\n`;
  }

  // Bold / strong
  if (node.tag === "strong" || node.tag === "b") {
    return `**${renderChildren(node, opts).trim()}**`;
  }

  // Emphasis
  if (node.tag === "em" || node.tag === "i") {
    return `*${renderChildren(node, opts).trim()}*`;
  }

  // Inline code
  if (node.tag === "code") {
    return `\`${escapeText(node.text)}\``;
  }

  // Default: render children
  return renderChildren(node, opts);
}

function renderChildren(
  node: HtmlNode,
  opts: { baseUrl: string; listDepth: number },
): string {
  return node.children.map((c) => nodeToMarkdown(c, opts)).join("");
}

function escapeText(text: string): string {
  return text.replace(/[`*_{}[\]()#+\-.!]/g, "\\$&");
}

function resolveUrl(src: string, baseUrl: string): string {
  if (!src) return "";
  if (src.startsWith("http://") || src.startsWith("https://")) return src;
  if (src.startsWith("//")) return `https:${src}`;
  if (src.startsWith("/")) {
    try {
      const base = new URL(baseUrl || "https://pardehantic.ir");
      return `${base.origin}${src}`;
    } catch {
      return src;
    }
  }
  return src;
}
