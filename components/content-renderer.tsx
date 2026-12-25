import Link from "next/link";

type Align = "left" | "right" | "center";
export type PipeTable = { head: string[]; align: Align[]; rows: string[][] };

function splitRow(line: string): string[] {
  return line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((cell) => cell.trim());
}

/** A GFM pipe table: a header row, a row of dashes, then body rows. Anything else is not a table. */
export function parsePipeTable(lines: string[]): PipeTable | null {
  if (lines.length < 2) return null;
  const head = splitRow(lines[0]);
  const rule = splitRow(lines[1]);
  if (rule.length !== head.length || !rule.every((cell) => /^:?-+:?$/.test(cell))) return null;
  const align = rule.map((cell): Align => (cell.endsWith(":") ? (cell.startsWith(":") ? "center" : "right") : "left"));
  const rows = lines.slice(2).map((line) => {
    const cells = splitRow(line).slice(0, head.length);
    return [...cells, ...Array<string>(head.length - cells.length).fill("")];
  });
  return { head, align, rows };
}

function renderInline(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g);
  return parts.map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return <strong key={index}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith("`") && part.endsWith("`")) {
      return <code key={index}>{part.slice(1, -1)}</code>;
    }
    const link = part.match(/^\[([^\]]+)\]\((\/[^)]*)\)$/);
    if (link && !link[2].startsWith("//")) {
      return <Link key={index} href={link[2]}>{link[1]}</Link>;
    }
    // Links that leave the site: https only, opened in a new tab and marked with the site's arrow.
    const external = part.match(/^\[([^\]]+)\]\((https:\/\/[^\s)"<>]+)\)$/);
    if (external) {
      return <a key={index} href={external[2]} target="_blank" rel="noopener">{external[1]}<span className="s-out" aria-hidden="true">↗</span></a>;
    }
    return part;
  });
}

export function ContentRenderer({ body }: { body: string }) {
  const lines = body.split("\n");
  const blocks: React.ReactNode[] = [];
  let listItems: string[] = [];
  let codeLines: string[] | null = null;
  let tableLines: string[] = [];

  function flushList() {
    if (listItems.length > 0) {
      blocks.push(
        <ul key={`list-${blocks.length}`}>
          {listItems.map((item) => (
            <li key={item}>{renderInline(item)}</li>
          ))}
        </ul>
      );
      listItems = [];
    }
  }

  function flushCode() {
    if (codeLines !== null) {
      blocks.push(<pre className="s-code" key={`code-${blocks.length}`} tabIndex={0}><code>{codeLines.join("\n")}</code></pre>);
      codeLines = null;
    }
  }

  function flushTable() {
    if (tableLines.length === 0) return;
    const table = parsePipeTable(tableLines);
    if (table) {
      const side = (index: number) => (table.align[index] === "right" ? "s-r" : undefined);
      blocks.push(
        <div className="s-table-wrap" key={`table-${blocks.length}`} tabIndex={0}>
          <table className="s-table">
            <thead>
              <tr>{table.head.map((cell, index) => <th key={index} scope="col" className={side(index)}>{renderInline(cell)}</th>)}</tr>
            </thead>
            <tbody>
              {table.rows.map((row, rowIndex) => (
                <tr key={rowIndex}>
                  {row.map((cell, index) => <td key={index} className={side(index)}>{renderInline(cell)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    } else {
      // Not a table after all: keep the lines as the paragraphs they were before tables existed.
      for (const line of tableLines) blocks.push(<p key={`p-${blocks.length}`}>{renderInline(line)}</p>);
    }
    tableLines = [];
  }

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (line.startsWith("```")) {
      if (codeLines === null) {
        flushList();
        flushTable();
        codeLines = [];
      } else {
        flushCode();
      }
      continue;
    }
    if (codeLines !== null) {
      codeLines.push(rawLine);
      continue;
    }
    if (line.startsWith("|")) {
      flushList();
      tableLines.push(line);
      continue;
    }
    flushTable();
    if (!line) {
      flushList();
      continue;
    }
    if (line.startsWith("## ")) {
      flushList();
      blocks.push(<h2 key={`h2-${blocks.length}`}>{line.slice(3)}</h2>);
      continue;
    }
    if (line.startsWith("### ")) {
      flushList();
      blocks.push(<h3 key={`h3-${blocks.length}`}>{line.slice(4)}</h3>);
      continue;
    }
    if (line.startsWith("- ")) {
      listItems.push(line.slice(2));
      continue;
    }
    flushList();
    blocks.push(<p key={`p-${blocks.length}`}>{renderInline(line)}</p>);
  }

  flushList();
  flushCode();
  flushTable();

  return <div className="rw-prose grid gap-5">{blocks}</div>;
}
