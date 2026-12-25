import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "bun:test";
import { getExaminationContent, getExaminationCopy } from "./examination/content";
import { painting } from "./examination/data";
import { tokenStream, tokenize } from "./examination/text-layout";
import { locales } from "./i18n";
import { phraseParts } from "./phrases";
import { getContentEntry } from "./content";
import { localizedMetadata, ogImageFor, ogImageNames } from "./metadata";
import { earlierWork, getEarlierWork, getLegalDetail, legalDetails } from "./detail-copy";
import { company, getSiteCopy, notePaintings, paintings } from "./site-copy";
import { articleData, breadcrumbData, externalLinks, notesIndexData } from "./structured-data";
import { earlierWorkSlugs, getWorkEntries, workEntries } from "./work-entries";

const root = process.cwd();
const read = (...parts: string[]) => readFileSync(join(root, ...parts), "utf8");
const pageFor = (path: string) => join(root, "app", "[locale]", ...path.split("/").filter(Boolean), "page.tsx");

type Redirect = { source: string; destination: string };
const redirects: Redirect[] = JSON.parse(read("vercel.json")).redirects;

describe("routes", () => {
  test("every navigation and footer link has a page", () => {
    const copy = getSiteCopy("en");
    const links = [...copy.nav.items, ...copy.footer.groups.flatMap((g) => g.links)].map((l) => l.href).filter((href) => !href.startsWith("https://"));
    for (const href of links) expect(existsSync(pageFor(href)) || existsSync(join(root, "app", "[locale]", "legal", "[slug]", "page.tsx"))).toBe(true);
    for (const href of copy.nav.items.map((i) => i.href)) expect(existsSync(pageFor(href))).toBe(true);
  });

  test("text pages use the new layouts, not the previous site's components", () => {
    const pages = ["notes/page.tsx", "notes/[slug]/page.tsx", "security/page.tsx", "privacy/page.tsx", "terms/page.tsx", "legal/[slug]/page.tsx", "earlier-work/page.tsx", "earlier-work/[slug]/page.tsx"];
    for (const page of pages) {
      const source = read("app", "[locale]", ...page.split("/"));
      for (const old of ["FooterDetailPage", "InstitutionalGrid", "PlaceholderImage", "rw-page-title"]) expect(source).not.toContain(old);
    }
  });

  test("retired routes no longer have pages", () => {
    for (const path of ["/creations", "/events", "/philosophy", "/articles", "/home", "/resources"]) {
      expect(existsSync(join(root, "app", "[locale]", path.slice(1)))).toBe(false);
      expect(existsSync(join(root, "app", path.slice(1)))).toBe(false);
    }
  });

  test("retired routes are permanently redirected to pages that exist", () => {
    const retired = ["/home", "/articles", "/philosophy", "/events", "/creations", "/creations/melix", "/creations/:slug", "/services/:slug", "/resources/:slug", "/work/:slug"];
    for (const path of retired) {
      expect(redirects.some((r) => r.source.startsWith(`/:locale(en|zh|ja|ko)${path}`))).toBe(true);
    }
    for (const r of redirects) {
      const destination = r.destination.replace(/^\/(:locale|en)/, "").replace(/#.*$/, "").replace(/\/$/, "").replace(":slug", "neuron");
      const target = destination === "" ? join(root, "app", "[locale]", "page.tsx") : pageFor(destination.startsWith("/earlier-work/") ? "/earlier-work/[slug]" : destination);
      expect(existsSync(target)).toBe(true);
    }
  });

  test("lab pages without a locale go to the English page", () => {
    for (const path of ["/datasets", "/work", "/melix", "/notes", "/earlier-work", "/products"]) {
      expect(redirects.some((r) => r.source === `${path}{/}?` && r.destination === `/en${path}/`)).toBe(true);
    }
  });

  test("the sitemap lists the new routes and keeps the visit page private", () => {
    const sitemap = read("app", "sitemap.ts");
    for (const path of ["/services", "/datasets", "/work", "/melix", "/products", "/company", "/earlier-work"]) expect(sitemap).toContain(`"${path}"`);
    expect(sitemap).not.toContain('"/meet"');
    expect(read("app", "[locale]", "meet", "page.tsx")).toContain("index: false");
  });

  test("the home page is the examination, with its own navigation", () => {
    expect(read("components", "home", "home-content.tsx")).toContain("<Examination");
    expect(read("app", "page.tsx")).toContain("HomeContent");
    expect(read("components", "site-header.tsx")).toContain("homePath");
    expect(read("components", "home", "examination.tsx")).toContain("<SiteNav");
  });
});

describe("products", () => {
  test("every language names the same projects, links them to the same sites and paints every card", () => {
    const en = getSiteCopy("en").products;
    for (const locale of locales) {
      const copy = getSiteCopy(locale).products;
      const host = (href: string) => new URL(href).host;
      expect(host(copy.lapla.href)).toBe(host(en.lapla.href));
      expect(copy.lapla.projects.map((p) => [host(p.href), p.painting])).toEqual(en.lapla.projects.map((p) => [host(p.href), p.painting]));
    }
    for (const p of en.lapla.projects) expect(existsSync(join(root, "public", paintings[p.painting].src))).toBe(true);
  });

  test("Japanese Skills is a small footer link in every language, not a product on the page", () => {
    for (const locale of locales) {
      const copy = getSiteCopy(locale);
      expect(copy.footer.groups.flatMap((g) => g.links).filter((l) => new URL(l.href, "https://random-walk.co.jp").host === "japaneseskills.com")).toHaveLength(1);
      expect(JSON.stringify(copy.products)).not.toContain("japaneseskills");
    }
  });

  test("the home page points to the products page", () => {
    expect(read("components", "home", "home-content.tsx")).toContain("<ProductsBand");
  });

  test("the home page points to the local LLM note in every language", () => {
    const source = read("components", "home", "home-content.tsx");
    expect(source).toContain('"/notes/local-llm-setup"');
    expect(source).not.toContain('locale === "ja"');
    for (const locale of locales) expect(getSiteCopy(locale).home.noteLine.link.length).toBeGreaterThan(0);
  });
});

describe("search and sharing", () => {
  test("every indexed page has its own share image on disk, in every language", () => {
    expect(existsSync(join(root, "public", "og", "default.jpg"))).toBe(true);
    for (const locale of locales) for (const name of ogImageNames) expect(existsSync(join(root, "public", "og", locale, `${name}.jpg`))).toBe(true);
    const pages = ["/", "/services", "/datasets", "/work", "/melix", "/products", "/company", "/contact", "/notes", "/earlier-work", "/security", "/privacy", "/terms",
      ...workEntries.map((e) => `/work/${e.slug}`), ...earlierWorkSlugs.map((s) => `/earlier-work/${s}`), "/legal/responsible-use", "/legal/security-review",
      "/notes/evaluate-local-lora", "/notes/private-deployment-boundaries", "/notes/local-llm-setup", "/notes/mini-pc-128gb-team"];
    for (const path of pages) expect(ogImageFor("ko", path, "x").url).toBe(`/og/ko/${path.replace(/^\//, "").replace(/\//g, "-") || "home"}.jpg`);
    for (const locale of locales) expect(ogImageFor(locale, "/notes/local-llm-setup", "x").url).toBe(`/og/${locale}/notes-local-llm-setup.jpg`);
  });

  test("the local LLM note links all four languages and x-default", () => {
    const available = locales.filter((locale) => Boolean(getContentEntry("notes", locale, "local-llm-setup")));
    expect(available).toEqual([...locales]);
    const meta = localizedMetadata("ja", "/notes/local-llm-setup", "MacでローカルLLMを構築する", "検証記録", { availableLocales: available, type: "article" });
    expect(meta.alternates?.canonical).toBe("/ja/notes/local-llm-setup/");
    expect(meta.alternates?.languages).toEqual({
      en: "/en/notes/local-llm-setup/", zh: "/zh/notes/local-llm-setup/", ja: "/ja/notes/local-llm-setup/", ko: "/ko/notes/local-llm-setup/", "x-default": "/en/notes/local-llm-setup/"
    });
    expect((meta.openGraph as { alternateLocale?: string[] }).alternateLocale).toEqual(["en_US", "zh_CN", "ko_KR"]);
  });

  test("the mini PC research piece links all four languages and x-default and shares its own image", () => {
    for (const locale of locales) {
      const note = getContentEntry("notes", locale, "mini-pc-128gb-team");
      const meta = localizedMetadata(locale, "/notes/mini-pc-128gb-team", String(note?.frontmatter.seoTitle), String(note?.frontmatter.metaDescription), { availableLocales: locales, type: "article", publishedTime: "2026-12-25" });
      expect(meta.alternates?.canonical).toBe(`/${locale}/notes/mini-pc-128gb-team/`);
      expect(meta.alternates?.languages).toEqual({
        en: "/en/notes/mini-pc-128gb-team/", zh: "/zh/notes/mini-pc-128gb-team/", ja: "/ja/notes/mini-pc-128gb-team/", ko: "/ko/notes/mini-pc-128gb-team/", "x-default": "/en/notes/mini-pc-128gb-team/"
      });
      const og = meta.openGraph as { type?: string; images?: { url: string }[] };
      expect(og.type).toBe("article");
      expect(og.images?.[0].url).toBe(`/og/${locale}/notes-mini-pc-128gb-team.jpg`);
      expect((meta.twitter as { card?: string; images?: string[] }).card).toBe("summary_large_image");
      expect((meta.twitter as { images?: string[] }).images).toEqual([`/og/${locale}/notes-mini-pc-128gb-team.jpg`]);
    }
  });

  test("the mini PC research piece's structured data names its subject and the lab pages it rests on", () => {
    const sources = ["https://lapla.si/research/rocm-or-vulkan/", "https://lapla.si/research/", "https://lapla.si/research/gpu-and-npu-together/"];
    for (const locale of locales) {
      const note = getContentEntry("notes", locale, "mini-pc-128gb-team")!;
      const tags = note.frontmatter.tags as string[];
      expect(externalLinks(note.body), locale).toEqual(sources);
      const data = JSON.parse(JSON.stringify(articleData({
        url: `/${locale}/notes/mini-pc-128gb-team/`, title: String(note.frontmatter.title), description: String(note.frontmatter.summary), published: String(note.frontmatter.date),
        modified: String(note.frontmatter.date), image: ogImageFor(locale, "/notes/mini-pc-128gb-team", "x").url, locale, about: tags, sources: externalLinks(note.body)
      })));
      expect(data["@context"]).toBe("https://schema.org");
      expect(data["@type"]).toBe("BlogPosting");
      for (const key of ["headline", "description", "datePublished", "dateModified", "inLanguage", "image", "mainEntityOfPage", "author", "publisher", "about", "citation", "isBasedOn"]) expect(data[key], `${locale} ${key}`).toBeTruthy();
      expect(data.headline).toBe(String(note.frontmatter.title));
      expect(data.datePublished).toBe("2026-12-25T00:00:00+09:00");
      expect(data.author.url).toBe("https://random-walk.co.jp/");
      expect(data.publisher.url).toBe("https://random-walk.co.jp/");
      expect(data.inLanguage).toBe(locale);
      expect(data.image).toBe(`https://random-walk.co.jp/og/${locale}/notes-mini-pc-128gb-team.jpg`);
      expect(data.mainEntityOfPage).toBe(`https://random-walk.co.jp/${locale}/notes/mini-pc-128gb-team/`);
      expect(data.author["@type"]).toBe("Organization");
      expect(data.publisher["@type"]).toBe("Organization");
      expect(data.about.map((thing: { name: string }) => thing.name)).toEqual(tags);
      expect(data.isBasedOn).toEqual(sources);
      expect(data.citation.map((work: { url: string }) => work.url)).toEqual(sources);
    }
  });

  test("a note that is not a research piece keeps the structured data it had", () => {
    const data = articleData({ url: "/ja/notes/x/", title: "T", description: "D", published: "2026-05-16", modified: "2026-09-28", image: "/og/ja/home.jpg", locale: "ja" });
    expect(Object.keys(data)).toEqual(["@context", "@type", "headline", "description", "datePublished", "dateModified", "inLanguage", "image", "mainEntityOfPage", "author", "publisher"]);
  });

  test("breadcrumbs and the notes index list absolute URLs in order", () => {
    const crumbs = JSON.parse(JSON.stringify(breadcrumbData([{ name: "Random Walk", path: "/ja/" }, { name: "ノート", path: "/ja/notes/" }, { name: "T", path: "/ja/notes/mini-pc-128gb-team/" }])));
    expect(crumbs["@type"]).toBe("BreadcrumbList");
    expect(crumbs.itemListElement.map((step: { position: number; item: string }) => [step.position, step.item])).toEqual([
      [1, "https://random-walk.co.jp/ja/"], [2, "https://random-walk.co.jp/ja/notes/"], [3, "https://random-walk.co.jp/ja/notes/mini-pc-128gb-team/"]
    ]);
    const index = JSON.parse(JSON.stringify(notesIndexData({ url: "/ja/notes/", title: "T", description: "D", locale: "ja", notes: [{ url: "/ja/notes/a/", title: "A" }, { url: "/ja/notes/b/", title: "B" }] })));
    expect(index["@type"]).toBe("CollectionPage");
    expect(index.mainEntity.itemListElement.map((item: { url: string }) => item.url)).toEqual(["https://random-walk.co.jp/ja/notes/a/", "https://random-walk.co.jp/ja/notes/b/"]);
    for (const locale of locales) expect(getSiteCopy(locale).notes.seoTitle.length, locale).toBeGreaterThan(10);
  });

  test("a note missing some translations has no alternates pointing at them", () => {
    const meta = localizedMetadata("ja", "/notes/example", "Title", "Description", { availableLocales: ["ja"], type: "article" });
    expect(meta.alternates?.languages).toEqual({ ja: "/ja/notes/example/" });
    expect((meta.openGraph as { alternateLocale?: string[] }).alternateLocale).toEqual([]);
  });

  test("pages declare an x-default language and a proper og:locale", () => {
    const meta = localizedMetadata("ja", "/services", "Services", "Description");
    expect((meta.alternates?.languages as Record<string, string>)["x-default"]).toBe("/en/services/");
    expect((meta.openGraph as { locale?: string }).locale).toBe("ja_JP");
    expect((meta.openGraph as { images?: { url: string }[] }).images?.[0].url).toBe("/og/ja/services.jpg");
  });
});

describe("booking functions", () => {
  // package.json is "type": "module", so Vercel runs these as Node ESM, which cannot resolve extensionless paths.
  test("import local modules with explicit .js extensions", () => {
    for (const file of ["slots.ts", "book.ts"]) {
      const source = read("api", "meet", file);
      for (const [, specifier] of source.matchAll(/from "(\.[^"]+)"/g)) expect(specifier.endsWith(".js")).toBe(true);
    }
  });

  test("are not redirected to a trailing slash", () => {
    expect(JSON.parse(read("vercel.json")).trailingSlash).toBeUndefined();
  });
});

describe("copy", () => {
  test("every locale has site copy", () => {
    for (const locale of locales) expect(getSiteCopy(locale).nav.items.length).toBe(6);
  });

  test("the site shows the address to the block, and only the legal pages carry the room number", () => {
    expect(company.addressBlock.endsWith("1丁目")).toBe(true);
    expect(company.addressFull).toContain("203");
    for (const page of ["company", "contact"]) expect(read("app", "[locale]", page, "page.tsx")).not.toContain("addressFull");
    expect(read("app", "[locale]", "contact", "page.tsx")).toContain("company.addressBlock");
    for (const page of ["terms", "privacy"]) expect(read("app", "[locale]", page, "page.tsx")).toContain("<LegalDocument");
    expect(read("components", "site", "legal-document.tsx")).toContain("<OperatorDetails");
  });

  test("work entries and earlier work are complete", () => {
    expect(workEntries.map((e) => e.slug)).toEqual(["mac-computer-use", "business-arenas", "turnvector", "sayit"]);
    expect(workEntries.find((e) => e.slug === "turnvector")?.status).toBe("In development");
    expect(earlierWorkSlugs).toHaveLength(5);
  });
});

describe("paintings", () => {
  test("every painting the site uses exists on disk", () => {
    const used = [...Object.values(paintings), ...workEntries.flatMap((e) => (e.painting ? [e.painting] : []))];
    for (const p of used) expect(existsSync(join(root, "public", p.src))).toBe(true);
    expect(existsSync(join(root, "public", painting.src))).toBe(true);
    expect(existsSync(join(root, "public", painting.ghost))).toBe(true);
  });

  test("every note and earlier-work page has its image, and product screenshots exist", () => {
    for (const slug of ["evaluate-local-lora", "private-deployment-boundaries", "local-llm-setup"]) expect(existsSync(join(root, "public", notePaintings[slug].src))).toBe(true);
    for (const slug of earlierWorkSlugs) {
      const exhibit = earlierWork[slug].exhibit;
      expect(exhibit).toBeDefined();
      expect(existsSync(join(root, "public", exhibit!.src))).toBe(true);
    }
    const melix = getSiteCopy("en").melix;
    for (const image of [melix.window, melix.cover]) expect(existsSync(join(root, "public", image.src))).toBe(true);
  });
});

describe("translations", () => {
  const shape = (value: unknown): unknown =>
    Array.isArray(value) ? value.map(shape) : value && typeof value === "object" ? Object.fromEntries(Object.entries(value).map(([k, v]) => [k, shape(v)])) : typeof value;

  test("every language has the same site copy, in the same shape, with every string filled", () => {
    const en = getSiteCopy("en");
    for (const locale of locales) {
      const copy = getSiteCopy(locale);
      const strip = (c: typeof en) => ({ ...c, addressBlock: [] });
      expect(shape(strip(copy))).toEqual(shape(strip(en)));
      const empty = JSON.stringify(copy).match(/"[^"]+":""/g) ?? [];
      expect(empty.filter((e) => !e.startsWith('"writeToEnd"'))).toEqual([]);
    }
  });

  test("every language has every work entry, earlier-work page and legal page", () => {
    for (const locale of locales) {
      expect(getWorkEntries(locale).map((e) => e.slug)).toEqual(workEntries.map((e) => e.slug));
      expect(getWorkEntries(locale).map((e) => Boolean(e.painting))).toEqual(workEntries.map((e) => Boolean(e.painting)));
      for (const slug of earlierWorkSlugs) {
        const page = getEarlierWork(locale, slug);
        expect(page?.exhibit?.src).toBe(earlierWork[slug].exhibit?.src);
        expect(page?.officialLink?.href).toBe(earlierWork[slug].officialLink?.href);
      }
      for (const slug of Object.keys(legalDetails)) expect(getLegalDetail(locale, slug)?.sections.length).toBe(legalDetails[slug as keyof typeof legalDetails].sections.length);
    }
  });

  test("translated pages carry no English prose", () => {
    const english = /\b(the|and|with|your|what|where|from|every)\b/i;
    for (const locale of ["zh", "ja", "ko"] as const) {
      const text = [JSON.stringify(getSiteCopy(locale)), JSON.stringify(getWorkEntries(locale)), JSON.stringify(getExaminationCopy(locale).steps)];
      const sentences = text.join(" ").match(/"[^"]{24,}"/g) ?? [];
      expect(sentences.filter((s) => english.test(s) && !/^"(Under our|Invoices from|System Settings|CapCut|Blender|Godot|Finder|iMovie)/.test(s))).toEqual([]);
    }
  });
});

describe("token wall", () => {
  test("words never fall into a fixed period, so a highlighted word cannot stack into a column", () => {
    const { domains } = getExaminationContent("en");
    for (const d of domains) {
      const tokens = tokenStream(d.trained, "en", 6000);
      expect(tokens.length).toBeGreaterThanOrEqual(6000);
      const top = [...d.candidates].sort((a, b) => b[2] - a[2])[0][0];
      const at = tokens.flatMap((t, i) => (t.t.replace(/[.,;:’']+$/, "") === top ? [i] : []));
      const gaps = new Set(at.slice(1).map((p, i) => p - at[i]));
      expect(at.length).toBeGreaterThan(20);
      expect(gaps.size).toBeGreaterThan(1);
      // Same text, same wall.
      expect(tokenStream(d.trained, "en", 6000).map((t) => t.t)).toEqual(tokens.map((t) => t.t));
    }
  });
});

describe("line breaks", () => {
  test("Chinese headings break between words and never before punctuation", () => {
    expect(phraseParts("一步一步走出来的路。")).toEqual(["一步", "一步", "走出来的路。"]);
    expect(phraseParts("现成的，或量身定制的。")).toEqual(["现成的，", "或量身", "定制的。"]);
    expect(phraseParts("微调适配器上线前，如何检查")).toEqual(["微调适配器", "上线前，", "如何", "检查"]);
    expect(phraseParts("A model is made in layers.")).toEqual(["A model is made in layers."]);
    expect(phraseParts("モデルは、層を重ねてつくられる。")).toEqual(["モデルは、層を重ねてつくられる。"]);
  });
});

describe("examination", () => {
  test("has six layers in order, starting with visible light and the token map", () => {
    for (const locale of locales) expect(getExaminationContent(locale).steps.map((s) => s.mode)).toEqual([0, 5, 1, 2, 3, 4]);
    expect(getExaminationContent("en").steps[0].title).toBe("A model is made in layers.");
  });

  test("every language labels every mark", () => {
    for (const locale of locales) {
      const { marks } = getExaminationCopy(locale);
      expect(marks.boxes).toHaveLength(painting.boxes.length);
      expect(marks.xray).toHaveLength(painting.xray.length);
      expect(marks.raking).toHaveLength(painting.raking.length);
      expect(marks.spots).toHaveLength(painting.spots.length);
    }
  });

  test("places every mark inside the painting", () => {
    const points = [...painting.boxes.map((b) => [b[0], b[1], b[0] + b[2], b[1] + b[3]]), ...painting.xray, ...painting.raking, ...painting.spots].flat().filter((n): n is number => typeof n === "number");
    for (const n of points) {
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThanOrEqual(1);
    }
    expect(painting.spots).toHaveLength(4);
  });

  test("the trained model's top word is the highlighted one in every demo, and the lens reads it as one word", () => {
    for (const locale of locales) {
      const { domains, highlighted, lang } = getExaminationContent(locale);
      expect(domains.map((d) => d.key)).toEqual(["contracts", "support", "accounts"]);
      for (const d of domains) {
        const trainedTop = [...d.candidates].sort((a, b) => b[2] - a[2])[0][0];
        const baseTop = [...d.candidates].sort((a, b) => b[1] - a[1])[0][0];
        expect(highlighted).toContain(trainedTop);
        expect(baseTop).not.toBe(trainedTop);
        for (const col of [1, 2]) expect(d.candidates.reduce((sum, c) => sum + (c[col] as number), 0)).toBeLessThanOrEqual(1);
        expect(d.trained[0].startsWith(d.prompt)).toBe(true);
        expect(tokenize(d.trained, lang).map((t) => t.t.replace(/[.,;:’']+$/, ""))).toContain(trainedTop);
        expect(d.prompt).not.toContain("|");
      }
    }
  });
});
