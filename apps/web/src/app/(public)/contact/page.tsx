'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useInView } from '@/hooks/use-in-view';
import { cn } from '@/lib/utils';
import { useI18n } from '@/i18n';
import { ParticleBackground } from '@/components/layout/particle-background';
import { Section } from '@/components/layout/section';
import { AnimatedGlowRing, AnimatedCheckmark } from '@/components/ui/animated-icons';

function AnimatedSection({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const { ref, isInView } = useInView();
  return (
    <div ref={ref} className={cn('animate-on-scroll', isInView && 'is-visible', className)}>
      {children}
    </div>
  );
}

const CONTACT_ICONS = ['📍', '📞', '✉️', '🕐'];

export default function ContactPage() {
  const [submitted, setSubmitted] = useState(false);
  const { t } = useI18n();
  const tc = t.contact;
  const contactInfo = tc.info.map((info, i) => ({ ...info, icon: CONTACT_ICONS[i] }));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
  };

  return (
    <>
      <ParticleBackground />

      {/* ── Hero ──────────────────────────── */}
      <section className="relative min-h-[50dvh] flex items-center overflow-hidden pt-24">
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-background/80 to-background pointer-events-none z-[1]" />
        <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 text-center">
          <div className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-1 sm:py-1.5 rounded-full border border-primary/20 bg-primary/5 text-2xs sm:text-xs text-primary font-medium mb-6 sm:mb-8 animate-fade-in-up">
            <span className="w-1.5 sm:w-2 h-1.5 sm:h-2 rounded-full bg-primary animate-pulse" />
            {tc.hero.badge}
          </div>
          <h1 className="text-3xl sm:text-5xl md:text-6xl font-bold tracking-tight mb-4 sm:mb-6 animate-fade-in-up">
            {tc.hero.title1} <span className="gradient-text">{tc.hero.title2}</span>
          </h1>
          <p className="text-sm sm:text-lg text-muted-foreground max-w-2xl mx-auto leading-relaxed animate-fade-in-up px-2 sm:px-0">
            {tc.hero.desc}
          </p>
        </div>
      </section>

      {/* ── Contact ────────────────────────── */}
      <Section>
        <div className="grid md:grid-cols-5 gap-10 max-w-5xl mx-auto">
          {/* Form */}
          <AnimatedSection className="md:col-span-3">
            {submitted ? (
              <div className="glass-card p-10 text-center">
                <div className="w-12 h-12 mx-auto mb-4">
                  <AnimatedCheckmark />
                </div>
                <h2 className="text-xl font-bold mb-2">{tc.success.title}</h2>
                <p className="text-sm text-muted-foreground mb-6">{tc.success.desc}</p>
                <button
                  onClick={() => setSubmitted(false)}
                  className="border border-border px-6 py-2.5 rounded-full text-sm font-medium hover:bg-muted transition-all"
                >
                  {tc.success.another}
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="glass-card p-8 space-y-5">
                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-xs font-medium text-muted-foreground">
                      {tc.form.name}
                    </label>
                    <input
                      required
                      className="w-full h-10 px-4 rounded-xl bg-background border border-border text-sm focus:outline-none focus:border-primary/50 transition-colors"
                      placeholder="Your name"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-medium text-muted-foreground">
                      {tc.form.email}
                    </label>
                    <input
                      required
                      type="email"
                      className="w-full h-10 px-4 rounded-xl bg-background border border-border text-sm focus:outline-none focus:border-primary/50 transition-colors"
                      placeholder="you@example.com"
                    />
                  </div>
                </div>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-xs font-medium text-muted-foreground">
                      {tc.form.phone}
                    </label>
                    <input
                      className="w-full h-10 px-4 rounded-xl bg-background border border-border text-sm focus:outline-none focus:border-primary/50 transition-colors"
                      placeholder="+971 5X XXX XXXX"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-medium text-muted-foreground">
                      {tc.form.subject}
                    </label>
                    <select
                      className="w-full h-10 px-4 rounded-xl bg-background border border-border text-sm focus:outline-none focus:border-primary/50 transition-colors"
                      defaultValue=""
                    >
                      <option value="" disabled>
                        {tc.form.subjectPlaceholder}
                      </option>
                      <option value="general">{tc.form.subjectGeneral}</option>
                      <option value="company-formation">{tc.form.subjectCompanyFormation}</option>
                      <option value="visa">{tc.form.subjectVisa}</option>
                      <option value="compliance">{tc.form.subjectCompliance}</option>
                      <option value="other">{tc.form.subjectOther}</option>
                    </select>
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-medium text-muted-foreground">
                    {tc.form.message}
                  </label>
                  <textarea
                    required
                    rows={5}
                    className="w-full px-4 py-3 rounded-xl bg-background border border-border text-sm focus:outline-none focus:border-primary/50 transition-colors resize-none"
                    placeholder="Tell us about your inquiry..."
                  />
                </div>
                <button
                  type="submit"
                  className="w-full bg-primary text-primary-foreground py-3 rounded-full text-sm font-medium hover:bg-primary/90 transition-all active:scale-[0.97] glow-button"
                >
                  {tc.form.submit}
                </button>
              </form>
            )}
          </AnimatedSection>

          {/* Info Sidebar */}
          <AnimatedSection className="md:col-span-2">
            <div className="space-y-4">
              {contactInfo.map((info) => (
                <div
                  key={info.label}
                  className="glass-card p-5 hover:scale-[1.02] transition-all duration-300"
                >
                  <div className="text-sm mb-1">{info.icon}</div>
                  <div className="text-xs text-muted-foreground mb-0.5">{info.label}</div>
                  <div className="text-sm font-medium">{info.value}</div>
                </div>
              ))}

              {/* Map placeholder */}
              <div className="glass-card p-5 h-40 flex items-center justify-center">
                <div className="text-center">
                  <div className="text-sm font-medium mb-1">{tc.map.city}</div>
                  <div className="text-xs text-muted-foreground">{tc.map.soon}</div>
                </div>
              </div>
            </div>
          </AnimatedSection>
        </div>
      </Section>

      {/* ── CTA ───────────────────────────── */}
      <Section dark>
        <div className="text-center">
          <h2 className="text-2xl md:text-3xl font-bold tracking-tight mb-4">{tc.cta.title}</h2>
          <p className="text-muted-foreground mb-8 max-w-md mx-auto">{tc.cta.desc}</p>
          <Link
            href="/wizard"
            className="relative bg-primary text-primary-foreground px-8 py-3.5 rounded-full text-sm font-medium hover:bg-primary/90 transition-all duration-200 active:scale-[0.97] glow-button"
          >
            {tc.cta.button}
          </Link>
        </div>
      </Section>
    </>
  );
}
