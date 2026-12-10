"use client";

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, ChevronRight, ExternalLink, RefreshCw } from 'lucide-react';
import DynamicNavbar from '@/components/DynamicNavbar';
import FooterSection from '@/components/landing/FooterSection';
import ClientEffects from '@/components/ClientEffects';
import type { GovernmentExam } from '@/data/governmentExams';

const officialOjasPortal = 'https://ojas.gujarat.gov.in/';

type FeedState =
  | { status: 'loading' }
  | { status: 'unavailable' }
  | { status: 'ready'; exams: GovernmentExam[] };

export default function GovernmentExamsPage() {
  const [feed, setFeed] = useState<FeedState>({ status: 'loading' });
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (feed.status !== 'loading') return;
    const controller = new AbortController();

    void fetch('/api/exams/ojas', { cache: 'no-store', signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error('OJAS feed unavailable');
        const payload = await response.json();
        if (payload.success !== true || payload.source !== 'OJAS' || !Array.isArray(payload.exams)) {
          throw new Error('Invalid OJAS feed response');
        }
        return payload.exams as GovernmentExam[];
      })
      .then(exams => {
        if (!controller.signal.aborted) setFeed({ status: 'ready', exams });
      })
      .catch(() => {
        if (!controller.signal.aborted) setFeed({ status: 'unavailable' });
      });

    return () => controller.abort();
  }, [feed.status]);

  const query = search.trim().toLowerCase();
  const exams = feed.status === 'ready' ? feed.exams : [];
  const filteredExams = exams.filter(exam =>
    [exam.title, exam.conductingBody].some(value => value?.toLowerCase().includes(query))
  );

  return (
    <div className="min-h-screen bg-slate-50">
      <DynamicNavbar />

      <main>
        <section className="border-b border-slate-200 bg-white pt-28 pb-10 sm:pt-32 sm:pb-14">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <nav aria-label="Breadcrumb" className="mb-6 flex items-center gap-2 text-sm text-slate-600">
              <Link href="/" className="hover:text-primary-700">Home</Link>
              <ChevronRight className="size-4" aria-hidden="true" />
              <span aria-current="page" className="font-semibold text-slate-900">Government Exams</span>
            </nav>

            <div className="max-w-2xl">
              <h1 className="font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
                Gujarat Government Recruitment
              </h1>
              <p className="mt-3 text-base leading-relaxed text-slate-600">
                Check recruitment advertisements and application instructions through Gujarat’s Online Job Application System (OJAS).
              </p>
              <a
                href={officialOjasPortal}
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-primary-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-800"
              >
                Open official OJAS portal
                <ExternalLink className="size-4" aria-hidden="true" />
              </a>
            </div>
          </div>
        </section>

        <section aria-labelledby="ojas-notices" className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
          <h2 id="ojas-notices" className="mb-4 font-display text-xl font-bold text-slate-900 sm:text-2xl">
            OJAS advertisements
          </h2>

          {feed.status === 'loading' && (
            <p role="status" className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-600">
              Checking the official OJAS feed…
            </p>
          )}

          {feed.status === 'unavailable' && (
            <div className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-5">
              <AlertCircle className="mt-0.5 size-5 shrink-0 text-slate-500" aria-hidden="true" />
              <div>
                <p role="status" className="font-semibold text-slate-900">The OJAS feed is unavailable here.</p>
                <p className="mt-1 text-sm leading-relaxed text-slate-600">
                  Visit the official portal for current advertisements and application dates.
                </p>
                <button
                  type="button"
                  onClick={() => setFeed({ status: 'loading' })}
                  className="mt-3 inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <RefreshCw className="size-4" aria-hidden="true" />
                  Try again
                </button>
              </div>
            </div>
          )}

          {feed.status === 'ready' && exams.length === 0 && (
            <p role="status" className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-600">
              The OJAS feed returned no advertisements.
            </p>
          )}

          {exams.length > 0 && (
            <>
              <label htmlFor="ojas-search" className="mb-1.5 block text-sm font-semibold text-slate-700">
                Search advertisements
              </label>
              <input
                id="ojas-search"
                type="search"
                value={search}
                onChange={event => setSearch(event.target.value)}
                className="mb-4 w-full max-w-md rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900"
              />
              <p role="status" className="mb-4 text-sm text-slate-600">
                {filteredExams.length === 0 ? 'No matching OJAS advertisements.' : `${filteredExams.length} of ${exams.length} OJAS advertisements`}
              </p>
              <ul className="grid gap-4 md:grid-cols-2">
                {filteredExams.map(exam => (
                  <li key={exam.id} className="rounded-2xl border border-slate-200 bg-white p-5">
                    {exam.conductingBody && <p className="text-sm text-slate-600">{exam.conductingBody}</p>}
                    <h3 className="mt-1 text-lg font-bold text-slate-900">{exam.title}</h3>
                    {exam.applicationEnd && (
                      <p className="mt-2 text-sm text-slate-700">Application deadline {exam.applicationEnd}</p>
                    )}
                    <a
                      href={exam.notificationPdf || exam.officialWebsite || officialOjasPortal}
                      className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-primary-700 hover:underline"
                    >
                      View on OJAS
                      <ExternalLink className="size-4" aria-hidden="true" />
                    </a>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </main>

      <FooterSection />
      <ClientEffects />
    </div>
  );
}
