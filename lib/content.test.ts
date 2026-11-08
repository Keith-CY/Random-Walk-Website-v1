import { describe, expect, test } from "bun:test";
import { getContentEntries, getContentEntry, parseFrontmatterMdx } from "./content";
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

  test("fails closed when required frontmatter fences are missing", () => {
    expect(() => parseFrontmatterMdx("# No frontmatter")).toThrow("frontmatter");
  });
});
