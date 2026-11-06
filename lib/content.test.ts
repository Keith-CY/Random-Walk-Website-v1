import { describe, expect, test } from "bun:test";
import { getContentEntries, getContentEntry, parseFrontmatterMdx } from "./content";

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

  test("discovers the local LLM note only in Japanese", () => {
    const note = getContentEntry("notes", "ja", "local-llm-setup");
    expect(note?.frontmatter.tested).toBe("2026-11-06");
    expect(note?.body).toContain("/ja/notes/evaluate-local-lora/");
    expect(getContentEntries("notes", "ja").some((entry) => entry.slug === "local-llm-setup")).toBe(true);
    for (const locale of ["en", "zh", "ko"] as const) {
      expect(getContentEntry("notes", locale, "local-llm-setup")).toBeNull();
    }
  });

  test("fails closed when required frontmatter fences are missing", () => {
    expect(() => parseFrontmatterMdx("# No frontmatter")).toThrow("frontmatter");
  });
});
