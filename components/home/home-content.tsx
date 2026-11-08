import Link from "next/link";
import { Examination } from "@/components/home/examination";
import { CloseSection } from "@/components/site/close-section";
import { JsonLd } from "@/components/site/json-ld";
import { ProductsBand } from "@/components/site/products-band";
import { getExaminationContent, getExaminationCopy } from "@/lib/examination/content";
import { localizePath, type Locale } from "@/lib/i18n";
import { company, getPaintings, getSiteCopy } from "@/lib/site-copy";
import { organizationData } from "@/lib/structured-data";

export function HomeContent({ locale }: { locale: Locale }) {
  const copy = getSiteCopy(locale);
  const exam = getExaminationCopy(locale);
  return (
    <main>
      <JsonLd data={organizationData(locale)} />
      <Examination
        locale={locale}
        nav={copy.nav}
        lensHint={copy.home.lensHint}
        email={company.email}
        still={getPaintings(locale).home}
        content={getExaminationContent(locale)}
        marks={exam.marks}
        ui={exam.ui}
      />
      <ProductsBand locale={locale} />
      <section className="s-section" aria-label={copy.notes.kicker}>
        <div className="s-wrap">
          <p className="s-lede" style={{ marginTop: 0 }}>{copy.home.noteLine.before}<Link className="s-link" href={localizePath(locale, "/notes/local-llm-setup")}>{copy.home.noteLine.link}</Link>{copy.home.noteLine.after}</p>
        </div>
      </section>
      <CloseSection locale={locale} />
    </main>
  );
}
