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
      expect(note?.body, locale).not.toMatch(/luoke|amd-ai-bench|[¥$€₩]|\d\s*(?:万?円|元|원|달러|dollars?|yen)/i);
    }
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
