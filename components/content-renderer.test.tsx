import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { ContentRenderer, parsePipeTable } from "./content-renderer";

const html = (body: string) => renderToStaticMarkup(<ContentRenderer body={body} />);

describe("content renderer", () => {
  test("headings, lists, code, bold and internal links render as before", () => {
    const out = html("## Title\n\nA **bold** word, `code` and [a note](/ja/notes/x/).\n\n- one\n- two\n\n```sh\necho hi\n```");
    // next/link adds the trailing slash from next.config only inside a build, so the slash is not compared here.
    expect(out.replace('href="/ja/notes/x"', 'href="/ja/notes/x/"')).toBe(
      '<div class="rw-prose grid gap-5"><h2>Title</h2><p>A <strong>bold</strong> word, <code>code</code> and <a href="/ja/notes/x/">a note</a>.</p>' +
      '<ul><li>one</li><li>two</li></ul><pre class="s-code" tabindex="0"><code>echo hi</code></pre></div>'
    );
  });

  test("an https link leaves the site in a new tab, without an opener, and is marked", () => {
    const out = html("See [the lab page](https://lapla.si/research/).");
    expect(out).toContain('<a href="https://lapla.si/research/" target="_blank" rel="noopener">the lab page<span class="s-out" aria-hidden="true">↗</span></a>');
  });

  test("links that are neither internal nor https stay plain text", () => {
    for (const target of ["http://example.com/", "//example.com/", "javascript:alert(1)", "mailto:a@example.com", "https://example.com/\"onmouseover=\"x"]) {
      const out = html(`A [link](${target}) here.`);
      expect(out, target).not.toContain("<a ");
      expect(out, target).toContain("[link](");
    }
  });

  test("a pipe table becomes a table in the site's table block, with right-aligned columns and links in cells", () => {
    const out = html("Before.\n\n| At once | Vulkan | ROCm |\n|---|---:|---:|\n| 1 | **47.4** | 44.5 |\n| 32 | 75 | [83](https://lapla.si/research/) |\n\nAfter.");
    expect(out).toContain('<div class="s-table-wrap" tabindex="0"><table class="s-table">');
    expect(out).toContain('<thead><tr><th scope="col">At once</th><th scope="col" class="s-r">Vulkan</th><th scope="col" class="s-r">ROCm</th></tr></thead>');
    expect(out).toContain('<tr><td>1</td><td class="s-r"><strong>47.4</strong></td><td class="s-r">44.5</td></tr>');
    expect(out).toContain('<td class="s-r"><a href="https://lapla.si/research/" target="_blank" rel="noopener">83');
    expect(out).toContain("<p>Before.</p>");
    expect(out).toContain("<p>After.</p>");
    expect(out.match(/<table/g)).toHaveLength(1);
  });

  test("a table directly after a list or before a heading still closes cleanly", () => {
    const out = html("- item\n| A | B |\n|---|---|\n| 1 | 2 |\n## Next");
    expect(out).toContain("<ul><li>item</li></ul><div class=\"s-table-wrap\"");
    expect(out).toContain("</table></div><h2>Next</h2>");
  });

  test("short rows are padded and long rows cut to the header's width", () => {
    expect(parsePipeTable(["| A | B |", "|---|---|", "| 1 |", "| 1 | 2 | 3 |"])?.rows).toEqual([["1", ""], ["1", "2"]]);
  });

  test("lines with pipes but no rule row are not a table", () => {
    expect(parsePipeTable(["| A | B |", "| 1 | 2 |"])).toBeNull();
    const out = html("| just | text |");
    expect(out).not.toContain("<table");
    expect(out).toContain("<p>| just | text |</p>");
  });

  test("pipes inside a code block are left alone", () => {
    const out = html("```sh\n| a | b |\n|---|---|\n```");
    expect(out).not.toContain("<table");
    expect(out).toContain("| a | b |");
  });
});
