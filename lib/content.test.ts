import { describe, expect, test } from "bun:test";
import { getContentEntries, getContentEntry, isResearchNote, parseFrontmatterMdx } from "./content";
import { locales } from "./i18n";

describe("content parsing", () => {
  test("parses frontmatter and body from repository MDX", () => {
    const parsed = parseFrontmatterMdx(`---
title: "Private model workflow"
status: "placeholder"
locale: "en"
deployment_modes:
  - "customer-vpc"
  - "air-gapped"
deliverables:
  - "Dataset Package"
---

## Problem

Private records cannot leave the boundary.
`);

    expect(parsed.frontmatter.title).toBe("Private model workflow");
    expect(parsed.frontmatter.status).toBe("placeholder");
    expect(parsed.frontmatter.deployment_modes).toEqual(["customer-vpc", "air-gapped"]);
    expect(parsed.frontmatter.deliverables).toEqual(["Dataset Package"]);
    expect(parsed.body).toContain("Private records");
  });

  test("discovers the local LLM note in every language, linking within its own language", () => {
    for (const locale of locales) {
      const note = getContentEntry("notes", locale, "local-llm-setup");
      expect(note?.frontmatter.tested).toBe("2026-11-06");
      expect(note?.body).toContain(`/${locale}/notes/evaluate-local-lora/`);
      expect(getContentEntries("notes", locale).some((entry) => entry.slug === "local-llm-setup")).toBe(true);
    }
  });

  test("the local LLM note's commands are the ones that were run, in every language", () => {
    const codeBlocks = (body = "") => body.match(/^```[^\n]*\n[\s\S]*?^```$/gm) ?? [];
    const source = codeBlocks(getContentEntry("notes", "ja", "local-llm-setup")?.body);
    expect(source).toHaveLength(5);
    for (const locale of locales) expect(codeBlocks(getContentEntry("notes", locale, "local-llm-setup")?.body)).toEqual(source);
  });

  test("the mini PC research piece exists in every language, marked as research, with the same numbers and lab links", () => {
    const figures = (body = "") => (body.match(/^\|.*\|$/gm) ?? []).slice().join(" ").match(/\d+(?:\.\d+)?/g) ?? [];
    const links = (body = "") => [...body.matchAll(/\]\((https?:[^)]*)\)/g)].map((match) => match[1]);
    const source = getContentEntry("notes", "ja", "mini-pc-128gb-team");
    expect(figures(source?.body)).toEqual(["1", "44", "1.8", "2", "36", "3.7", "4", "26", "6.6", "8", "11", "6.2", "16", "6", "6.4", "32", "3", "12.7", "33", "35", "88", "242", "85", "100", "3.1", "3.3"]);
    expect(new Set(links(source?.body))).toEqual(new Set(["https://lapla.si/research/rocm-or-vulkan/", "https://lapla.si/research/gpu-and-npu-together/", "https://lapla.si/research/"]));
    for (const locale of locales) {
      const note = getContentEntry("notes", locale, "mini-pc-128gb-team");
      expect(note && isResearchNote(note), locale).toBe(true);
      expect(figures(note?.body), locale).toEqual(figures(source?.body));
      expect(links(note?.body), locale).toEqual(links(source?.body));
      expect(note?.body, locale).toContain(`/${locale}/notes/private-deployment-boundaries/`);
      expect(note?.body, locale).not.toMatch(/luoke|[¥$€₩]|\d\s*(?:万?円|元|원|달러|dollars?|yen)/i);
    }
  });

  test("the mini PC research piece has a search title and description within the limits, answer first, in every language", () => {
    // Full-width characters count 1, the rest a half: what a Japanese, Chinese or Korean result line fits.
    const width = (text: string) => [...text].reduce((sum, char) => sum + (/[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe4f\uff00-\uff60\uffe0-\uffe6]/.test(char) ? 1 : 0.5), 0);
    const answer = { ja: /4人まで/, zh: /4 个人/, en: /four people/i, ko: /4명까지/ };
    const titles = new Set<string>();
    for (const locale of locales) {
      const note = getContentEntry("notes", locale, "mini-pc-128gb-team");
      const title = String(note?.frontmatter.seoTitle ?? "");
      const description = String(note?.frontmatter.metaDescription ?? "");
      expect(title, locale).toMatch(answer[locale]);
      expect(description, locale).toMatch(answer[locale]);
      expect(description, locale).toContain("Qwen4-35B-A3B");
      if (locale === "en") {
        expect(title.length, locale).toBeLessThanOrEqual(60);
        expect(description.length, locale).toBeLessThanOrEqual(155);
      } else {
        expect(width(title), locale).toBeLessThanOrEqual(32);
        expect(width(description), locale).toBeLessThanOrEqual(110);
      }
      expect(description.length, locale).toBeGreaterThanOrEqual(60);
      // Every figure in the description is one the piece itself gives.
      const shown = `${note?.frontmatter.title} ${note?.body}`.replace(/[,，\s]/g, "");
      for (const figure of description.replace(/Qwen4-35B-A3B|Ryzen AI Max 390/g, "").match(/\d+(?:\.\d+)?/g) ?? []) expect(shown, `${locale} ${figure}`).toContain(figure);
      expect(`${title} ${description}`, locale).not.toMatch(/luoke|[¥$€₩]|限界|局限|한계|limits?\b/i);
      titles.add(title);
    }
    expect(titles.size).toBe(locales.length);
  });

  test("the earlier notes are not research pieces", () => {
    for (const locale of locales) {
      expect(getContentEntries("notes", locale).filter(isResearchNote).map((entry) => entry.slug), locale).toEqual(["mini-pc-128gb-team"]);
    }
  });

  test("fails closed when required frontmatter fences are missing", () => {
    expect(() => parseFrontmatterMdx("# No frontmatter")).toThrow("frontmatter");
  });
});
