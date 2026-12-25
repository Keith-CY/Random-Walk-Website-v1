import Link from "next/link";
import { notFound } from "next/navigation";
import { ContentRenderer } from "@/components/content-renderer";
import { CloseSection } from "@/components/site/close-section";
import { JsonLd } from "@/components/site/json-ld";
import { PaintingHero } from "@/components/site/painting-hero";
import { getContentEntries, getContentEntry, getString, getStringArray, isResearchNote } from "@/lib/content";
import { isLocale, locales, localizePath } from "@/lib/i18n";
import { localizedMetadata, ogImageFor } from "@/lib/metadata";
import { articleData, breadcrumbData, externalLinks, tokyoTime } from "@/lib/structured-data";
import { getNotePainting, getSiteCopy } from "@/lib/site-copy";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return locales.flatMap((locale) => getContentEntries("notes", locale).map((entry) => ({ locale, slug: entry.slug })));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();
  const entry = getContentEntry("notes", locale, slug);
  if (!entry) notFound();
  const title = getString(entry.frontmatter, "title");
  const seoTitle = getString(entry.frontmatter, "seoTitle", title);
  const date = getString(entry.frontmatter, "date");
  const metadata = localizedMetadata(locale, `/notes/${slug}`, seoTitle, getString(entry.frontmatter, "metaDescription", getString(entry.frontmatter, "summary")), {
    type: "article",
    publishedTime: date ? tokyoTime(date) : undefined,
    modifiedTime: getString(entry.frontmatter, "updated", date) ? tokyoTime(getString(entry.frontmatter, "updated", date)) : undefined,
    availableLocales: locales.filter((item) => Boolean(getContentEntry("notes", item, slug)))
  });
  return getString(entry.frontmatter, "seoTitle") ? { ...metadata, title: { absolute: seoTitle } } : metadata;
}

export default async function NotePage({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();
  const entry = getContentEntry("notes", locale, slug);
  if (!entry) notFound();
  const copy = getSiteCopy(locale).notes;
  const date = getString(entry.frontmatter, "date");
  const tested = getString(entry.frontmatter, "tested");

  const title = getString(entry.frontmatter, "title");
  const summary = getString(entry.frontmatter, "summary");
  const research = isResearchNote(entry);
  const url = `/${locale}/notes/${slug}/`;
  const note = { url, title, description: summary, published: date, modified: getString(entry.frontmatter, "updated", date), image: ogImageFor(locale, `/notes/${slug}`, title).url, locale };
  const article = articleData(note);

  return (
    <main>
      {date ? (research
        // A research piece adds what it is about, the lab pages it rests on, and where it sits in the site.
        ? <><JsonLd data={articleData({ ...note, about: getStringArray(entry.frontmatter, "tags"), sources: externalLinks(entry.body) })} /><JsonLd data={breadcrumbData([{ name: "Random Walk", path: `/${locale}/` }, { name: copy.kicker, path: `/${locale}/notes/` }, { name: title, path: url }])} /></>
        : <JsonLd data={article} />) : null}
      <PaintingHero painting={getNotePainting(locale, slug)} kicker={research ? `${copy.kicker} · ${copy.research.label}` : copy.kicker} title={getString(entry.frontmatter, "title")} lede={getString(entry.frontmatter, "summary")} titleId="note-title" />
      <section className="s-section" aria-label={getString(entry.frontmatter, "title")}>
        <div className="s-wrap s-split">
          <aside className="s-note-meta">
            <dl className="s-dl" style={{ marginTop: 0 }}>
              {date ? <><dt>{copy.date}</dt><dd><time className="s-num" dateTime={date}>{date}</time></dd></> : tested ? <><dt>{copy.tested}</dt><dd><time className="s-num" dateTime={tested}>{tested}</time></dd></> : null}
              <dt>{copy.by}</dt><dd>{getString(entry.frontmatter, "author")}</dd>
              <dt>{copy.topics}</dt><dd>{getStringArray(entry.frontmatter, "tags").join(", ")}</dd>
            </dl>
            <p style={{ marginTop: 28 }}><Link className="s-link" href={localizePath(locale, "/notes")}>{copy.back}</Link></p>
          </aside>
          <article className="s-doc">
            <ContentRenderer body={entry.body} />
          </article>
        </div>
      </section>
      <CloseSection locale={locale} />
    </main>
  );
}
