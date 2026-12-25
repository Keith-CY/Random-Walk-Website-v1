import { locales, type Locale } from "./i18n";
import { siteUrl } from "./metadata";
import { company, getSiteCopy } from "./site-copy";

const organizationId = `${siteUrl}/#organization`;

/** A note's date as a full time in Tokyo: Google and LinkedIn read a bare date as invalid or as midnight UTC. */
export function tokyoTime(date: string): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) ? `${date}T00:00:00+09:00` : date;
}

// The public site gives the address to the neighbourhood only; the street address lives on the legal pages.
export function organizationData(locale: Locale) {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": organizationId,
        name: "Random Walk",
        legalName: company.name,
        alternateName: company.nameLatin,
        url: `${siteUrl}/`,
        logo: `${siteUrl}/apple-touch-icon.png`,
        email: company.email,
        foundingDate: company.registeredIso,
        description: getSiteCopy(locale).home.description,
        address: { "@type": "PostalAddress", addressLocality: "Higashiyamato", addressRegion: "Tokyo", addressCountry: "JP" },
        knowsAbout: ["Custom language models", "Datasets", "Fine-tuning", "Model evaluation", "On-premises AI deployment", "Apple Silicon inference"]
      },
      {
        "@type": "WebSite",
        "@id": `${siteUrl}/#website`,
        name: "Random Walk",
        url: `${siteUrl}/`,
        inLanguage: [...locales],
        publisher: { "@id": organizationId }
      }
    ]
  };
}

type ArticleNote = {
  url: string; title: string; description: string; published: string; modified: string; image: string; locale: string;
  /** Research pieces also say what they are about and which published measurements they rest on. */
  about?: string[]; sources?: string[];
};

export function articleData(note: ArticleNote) {
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: note.title,
    description: note.description,
    datePublished: tokyoTime(note.published),
    dateModified: tokyoTime(note.modified),
    inLanguage: note.locale,
    image: `${siteUrl}${note.image}`,
    mainEntityOfPage: `${siteUrl}${note.url}`,
    author: { "@id": organizationId, "@type": "Organization", name: "Random Walk", url: `${siteUrl}/` },
    publisher: { "@id": organizationId, "@type": "Organization", name: "Random Walk", url: `${siteUrl}/`, logo: { "@type": "ImageObject", url: `${siteUrl}/apple-touch-icon.png` } },
    ...(note.about?.length ? { about: note.about.map((name) => ({ "@type": "Thing", name })), keywords: note.about.join(", ") } : {}),
    ...(note.sources?.length ? { isBasedOn: note.sources, citation: note.sources.map((url) => ({ "@type": "CreativeWork", url })) } : {})
  };
}

/** The links a note makes to pages outside the site, each once, in the order they appear. */
export function externalLinks(body: string): string[] {
  return [...new Set([...body.matchAll(/\]\((https:\/\/[^\s)"<>]+)\)/g)].map((match) => match[1]))];
}

/** Where a page sits in the site: each step is a name and a site path such as `/ja/notes/`. */
export function breadcrumbData(steps: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: steps.map((step, i) => ({ "@type": "ListItem", position: i + 1, name: step.name, item: `${siteUrl}${step.path}` }))
  };
}

/** The notes index: the page itself and the notes it lists, in the order shown. */
export function notesIndexData(page: { url: string; title: string; description: string; locale: string; notes: { url: string; title: string }[] }) {
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: page.title,
    description: page.description,
    url: `${siteUrl}${page.url}`,
    inLanguage: page.locale,
    isPartOf: { "@id": `${siteUrl}/#website` },
    publisher: { "@id": organizationId },
    mainEntity: {
      "@type": "ItemList",
      itemListElement: page.notes.map((note, i) => ({ "@type": "ListItem", position: i + 1, name: note.title, url: `${siteUrl}${note.url}` }))
    }
  };
}

// The products page: the lab Random Walk funds, and that lab's public projects.
export function productsData(locale: Locale) {
  const { lapla } = getSiteCopy(locale).products;
  const lab = { "@type": "Organization", name: lapla.name, url: lapla.href, funder: { "@id": organizationId } };
  const items = [
    lab,
    ...lapla.projects.map((p) => (p.href.startsWith("https://github.com/")
      ? { "@type": "SoftwareSourceCode", name: p.name, codeRepository: p.href, creator: lab }
      : { "@type": "WebSite", name: p.name, url: p.href, publisher: lab }))
  ];
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    itemListElement: items.map((item, i) => ({ "@type": "ListItem", position: i + 1, item }))
  };
}
