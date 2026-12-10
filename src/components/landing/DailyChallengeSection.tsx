"use client";

import Link from 'next/link';
import { useLanguage } from '@/context/LanguageContext';

export default function DailyChallengeSection() {
  const { t } = useLanguage();

  return (
    <section className="py-24 md:py-32 bg-white relative overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
            <div className="grid lg:grid-cols-2 gap-16 items-center">
                <div aria-hidden="true" className="order-2 lg:order-1 relative h-[450px] flex items-center justify-center">
                    {/* Premium App Mockup UI */}
                    <div className="absolute bg-white border border-dark-100 shadow-[0_30px_60px_rgba(8,112,184,0.15)] rounded-[2.5rem] w-full max-w-[340px] h-[420px] p-6 flex flex-col z-10 transform -rotate-2 hover:rotate-0 transition-transform duration-500">
                        <div className="flex items-center gap-3 mb-6">
                            <div className="w-10 h-10 bg-primary-100 rounded-full flex items-center justify-center text-primary-700 font-bold">MZ</div>
                            <span className="font-bold text-dark-900 text-lg">{t('challengeCardTitle')}</span>
                        </div>
                        <div className="bg-dark-50 rounded-xl p-4 mb-4 border border-dark-100 flex-1">
                            <div className="flex justify-between text-xs font-bold text-dark-500 mb-2">
                                <span>{t('challengePreviewPosition')}</span>
                            </div>
                            <div className="w-full h-2 bg-dark-200 rounded-full mb-4 overflow-hidden">
                                <div className="w-4/5 h-full bg-primary-500 rounded-full"></div>
                            </div>
                            <div className="h-4 bg-dark-200 rounded w-3/4 mb-2"></div>
                            <div className="h-4 bg-dark-200 rounded w-1/2"></div>
                        </div>
                        
                        <div className="space-y-2 mt-auto">
                            <div className="h-10 bg-primary-50 border border-primary-200 rounded-lg"></div>
                            <div className="h-10 bg-success-50 border border-success-200 rounded-lg flex items-center px-4 justify-between">
                                <span className="text-success-700 font-bold text-sm">{t('heroCorrectAnswer')}</span>
                                <svg className="w-4 h-4 text-success-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path></svg>
                            </div>
                            <div className="h-10 bg-dark-50 border border-dark-100 rounded-lg"></div>
                        </div>
                    </div>
                    {/* Decorative Behind Mockup */}
                    <div className="absolute w-64 h-64 bg-primary-100 rounded-full blur-3xl opacity-50 z-0"></div>
                </div>
                
                <div className="order-1 lg:order-2 space-y-8">
                    <span className="inline-block bg-primary-50 text-primary-700 font-bold px-4 py-2 rounded-full text-sm tracking-wide border border-primary-100">
                      {t('challengeBadge')}
                    </span>
                    <h2 className="font-display text-4xl md:text-5xl font-bold text-dark-900 leading-tight">
                      {t('challengeTitle')}
                    </h2>
                    <p className="text-lg text-dark-600 leading-relaxed">
                      {t('challengeSubtitle')}
                    </p>
                    <ul className="space-y-4">
                        <li className="flex items-center gap-4 text-dark-800 font-medium">
                            <div className="w-10 h-10 rounded-xl bg-success-50 text-success-600 border border-success-100 flex items-center justify-center shrink-0">
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path></svg>
                            </div>
                            <span>{t('challengeBenefit1')}</span>
                        </li>
                        <li className="flex items-center gap-4 text-dark-800 font-medium">
                            <div className="w-10 h-10 rounded-xl bg-primary-50 text-primary-600 border border-primary-100 flex items-center justify-center shrink-0">
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
                            </div>
                            <span>{t('challengeBenefit2')}</span>
                        </li>
                        <li className="flex items-center gap-4 text-dark-800 font-medium">
                            <div className="w-10 h-10 rounded-xl bg-accent-50 text-accent-600 border border-accent-100 flex items-center justify-center shrink-0">
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z"></path></svg>
                            </div>
                            <span>{t('challengeBenefit3')}</span>
                        </li>
                    </ul>
                    <div className="pt-4">
                        <Link href="/daily-challenge" className="inline-block bg-primary-900 hover:bg-primary-800 text-white px-8 py-4 rounded-xl font-bold text-lg transition-all shadow-xl hover:-translate-y-1">
                          {t('challengeButton')}
                        </Link>
                    </div>
                </div>
            </div>
        </div>
    </section>
  );
}
