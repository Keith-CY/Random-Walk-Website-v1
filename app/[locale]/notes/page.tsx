import Image from "next/image";
import Link from "next/link";
import { CloseSection } from "@/components/site/close-section";
import { PageIntro } from "@/components/site/page-intro";
import { getContentEntries, getString, isResearchNote } from "@/lib/content";
import { isLocale, localizePath } from "@/lib/i18n";
import { localizedMetadata } from "@/lib/metadata";
import { getNotePainting, getSiteCopy } from "@/lib/site-copy";
import { breadcrumbData, notesIndexData } from "@/lib/structured-data";
import { JsonLd } from "@/components/site/json-ld";
import { notFound } from "next/navigation";

export const dynamic = "force-static";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const copy = getSiteCopy(locale).notes;
  return localizedMetadata(locale, "/notes", copy.seoTitle, copy.lede);
}

export default async function NotesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const copy = getSiteCopy(locale).notes;
  const entryDate = (entry: { frontmatter: Record<string, string | string[]> }) => getString(entry.frontmatter, "date", getString(entry.frontmatter, "tested"));
  const entries = getContentEntries("notes", locale).sort((a, b) => entryDate(b).localeCompare(entryDate(a)));
  // Research pieces (frontmatter `kind: "research"`) are listed first, under their own label.
  const research = entries.filter(isResearchNote);
  const others = entries.filter((entry) => !isResearchNote(entry));

  const card = (entry: (typeof entries)[number], Heading: "h2" | "h3") => {
    const art = getNotePainting(locale, entry.slug);
    const date = entryDate(entry);
    const isTestDate = !getString(entry.frontmatter, "date") && Boolean(getString(entry.frontmatter, "tested"));
    return (
      <Link className="s-card" key={entry.slug} href={localizePath(locale, `/notes/${entry.slug}`)}>
        <div className="s-card-art">
          <Image src={art.src} alt={art.alt} fill sizes="(max-width: 760px) 100vw, 50vw" />
        </div>
        <time className="s-caption s-num" dateTime={date}>{isTestDate ? `${copy.tested} ${date}` : date}</time>
        <Heading className="s-h3">{getString(entry.frontmatter, "title")}</Heading>
        <p style={{ margin: 0, lineHeight: 1.6 }}>{getString(entry.frontmatter, "summary")}</p>
      </Link>
    );
  };

  return (
    <main>
      <JsonLd data={notesIndexData({ url: `/${locale}/notes/`, title: copy.seoTitle, description: copy.lede, locale, notes: [...research, ...others].map((entry) => ({ url: `/${locale}/notes/${entry.slug}/`, title: getString(entry.frontmatter, "title") })) })} />
      <JsonLd data={breadcrumbData([{ name: "Random Walk", path: `/${locale}/` }, { name: copy.kicker, path: `/${locale}/notes/` }])} />
      <PageIntro kicker={copy.kicker} title={copy.title} lede={copy.lede} titleId="notes-title" />
      {research.length > 0 ? (
        <section className="s-section" aria-labelledby="notes-research">
          <div className="s-wrap s-split">
            <div>
              <h2 className="s-h2" id="notes-research">{copy.research.label}</h2>
              <p className="s-lede">{copy.research.lede}</p>
            </div>
            <div className="s-cards">{research.map((entry) => card(entry, "h3"))}</div>
          </div>
        </section>
      ) : null}
      <section className="s-section" aria-label={copy.kicker}>
        <div className="s-wrap">
          <div className="s-cards s-cards-2">{others.map((entry) => card(entry, "h2"))}</div>
        </div>
      </section>
      <CloseSection locale={locale} />
    </main>
  );
}
