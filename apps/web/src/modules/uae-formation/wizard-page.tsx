'use client';

import { useState } from 'react';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { api } from '@/lib/api';
import { useI18n } from '@/i18n';
import { ParticleBackground } from '@/components/layout/particle-background';
import { SectionHeader } from '@/components/layout/section';
import { AnimatedGlowRing, AnimatedCheckmark } from '@/components/ui/animated-icons';

type FormData = {
  nationality: string;
  current_location: string;
  business_activity: string;
  number_of_shareholders: number;
  number_of_employees_planned: number;
  visa_required: string;
  office_requirement: string;
  preferred_emirate: string;
  budget_range: string;
  target_timeline: string;
  full_name: string;
  email: string;
  phone: string;
  preferred_contact_method: string;
};

interface Recommendation {
  setup_type: string;
  explanation: string;
  recommended_free_zones?: { name: string; emirate: string; features?: string[] }[];
  estimated_investment: Record<string, any>;
  required_documents: string[];
  next_step: string;
}

const initialForm: FormData = {
  nationality: '',
  current_location: '',
  business_activity: '',
  number_of_shareholders: 1,
  number_of_employees_planned: 0,
  visa_required: '',
  office_requirement: '',
  preferred_emirate: '',
  budget_range: '',
  target_timeline: '',
  full_name: '',
  email: '',
  phone: '',
  preferred_contact_method: 'email',
};

export default function WizardPage() {
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<FormData>(initialForm);
  const [loading, setLoading] = useState(false);
  const [recommendation, setRecommendation] = useState<Recommendation | null>(null);
  const [error, setError] = useState('');
  const { t } = useI18n();
  const tw = t.wizard;
  const tf = tw.fields;
  const steps = tw.steps.map((s, i) => ({ num: String(i + 1), title: s.title, desc: s.desc }));

  const update =
    (field: keyof FormData) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setForm((f) => ({ ...f, [field]: e.target.value }));

  const canNext = () => {
    if (step === 0) return form.nationality && form.current_location && form.business_activity;
    if (step === 1)
      return (
        form.visa_required && form.office_requirement && form.budget_range && form.target_timeline
      );
    return form.full_name && form.email && form.phone;
  };

  const handleSubmit = async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.post('/wizard/submit', form);
      setRecommendation(data);
    } catch (err: any) {
      setError(err.response?.data?.detail || tw.error);
    } finally {
      setLoading(false);
    }
  };

  if (recommendation) {
    return (
      <>
        <ParticleBackground />
        <section className="relative min-h-screen flex items-center pt-24 pb-12">
          <div className="absolute inset-0 bg-gradient-to-b from-transparent via-background/80 to-background pointer-events-none" />
          <div className="relative z-10 w-full max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
            <SectionHeader title={tw.result.title} subtitle={tw.result.subtitle} />

            <div className="glass-card p-8 md:p-10 space-y-8">
              <div className="text-center">
                <div className="w-14 h-14 rounded-2xl bg-primary flex items-center justify-center mx-auto mb-4">
                  <AnimatedCheckmark className="text-white w-7 h-7" />
                </div>
                <h2 className="text-2xl font-bold mb-2 capitalize">
                  {recommendation.setup_type.replace('_', ' ')}
                </h2>
                <p className="text-sm text-muted-foreground">{recommendation.explanation}</p>
              </div>

              {recommendation.recommended_free_zones &&
                recommendation.recommended_free_zones.length > 0 && (
                  <div>
                    <h3 className="font-semibold mb-3">{tw.result.freeZones}</h3>
                    <div className="space-y-3">
                      {recommendation.recommended_free_zones.map((fz) => (
                        <div
                          key={fz.name}
                          className="glass-card p-4 flex items-center justify-between"
                        >
                          <div>
                            <div className="font-medium text-sm">{fz.name}</div>
                            <div className="text-xs text-muted-foreground">{fz.emirate}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

              {recommendation.required_documents.length > 0 && (
                <div>
                  <h3 className="font-semibold mb-3">{tw.result.requiredDocs}</h3>
                  <ul className="space-y-2">
                    {recommendation.required_documents.map((doc) => (
                      <li key={doc} className="flex items-center gap-2 text-sm">
                        <span className="w-1.5 h-1.5 rounded-full bg-primary shrink-0" />
                        {doc}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="pt-4 border-t border-border/50 flex flex-col sm:flex-row gap-3 justify-center">
                <Link
                  href="/contact"
                  className="bg-primary text-primary-foreground px-8 py-3 rounded-full text-sm font-medium hover:bg-primary/90 transition-all text-center"
                >
                  {recommendation.next_step || tw.result.talkToExpert}
                </Link>
                <button
                  onClick={() => {
                    setRecommendation(null);
                    setStep(0);
                    setForm(initialForm);
                  }}
                  className="border border-border px-8 py-3 rounded-full text-sm font-medium hover:bg-muted transition-all"
                >
                  {tw.result.startOver}
                </button>
              </div>
            </div>
          </div>
        </section>
      </>
    );
  }

  return (
    <>
      <ParticleBackground />
      <section className="relative min-h-screen flex items-center pt-24 pb-12">
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-background/80 to-background pointer-events-none" />
        <div className="relative z-10 w-full max-w-2xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Steps indicator */}
          <div className="flex items-center justify-center gap-3 mb-10">
            {steps.map((s, i) => (
              <div key={s.num} className="flex items-center gap-3">
                <div
                  className={cn(
                    'w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all',
                    i <= step
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-muted text-muted-foreground'
                  )}
                >
                  {i < step ? <AnimatedCheckmark className="w-4 h-4 text-white" /> : s.num}
                </div>
                <span
                  className={cn(
                    'text-xs hidden sm:block',
                    i <= step ? 'text-foreground' : 'text-muted-foreground'
                  )}
                >
                  {s.title}
                </span>
                {i < steps.length - 1 && <div className="w-8 h-px bg-border" />}
              </div>
            ))}
          </div>

          <SectionHeader title={steps[step].title} subtitle={steps[step].desc} />

          <div className="glass-card p-8 md:p-10">
            {error && (
              <div className="text-xs text-destructive bg-destructive/10 border border-destructive/20 rounded-xl px-4 py-3 mb-4">
                {error}
              </div>
            )}

            {step === 0 && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <label className="text-xs font-medium text-muted-foreground">
                    {tf.nationality}
                  </label>
                  <input
                    value={form.nationality}
                    onChange={update('nationality')}
                    className="w-full h-11 px-4 rounded-xl bg-background border border-border text-sm focus:outline-none focus:border-primary/50"
                    placeholder={tf.nationalityPlaceholder}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-medium text-muted-foreground">
                    {tf.currentLocation}
                  </label>
                  <select
                    value={form.current_location}
                    onChange={update('current_location')}
                    className="w-full h-11 px-4 rounded-xl bg-background border border-border text-sm focus:outline-none focus:border-primary/50"
                  >
                    <option value="">{tw.select}</option>
                    <option value="uae_resident">{tf.uaeResident}</option>
                    <option value="outside_uae">{tf.outsideUae}</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-medium text-muted-foreground">
                    {tf.businessActivity}
                  </label>
                  <input
                    value={form.business_activity}
                    onChange={update('business_activity')}
                    className="w-full h-11 px-4 rounded-xl bg-background border border-border text-sm focus:outline-none focus:border-primary/50"
                    placeholder={tf.businessActivityPlaceholder}
                  />
                </div>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-xs font-medium text-muted-foreground">
                      {tf.shareholders}
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={form.number_of_shareholders}
                      onChange={update('number_of_shareholders')}
                      className="w-full h-11 px-4 rounded-xl bg-background border border-border text-sm focus:outline-none focus:border-primary/50"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-medium text-muted-foreground">
                      {tf.employees}
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={form.number_of_employees_planned}
                      onChange={update('number_of_employees_planned')}
                      className="w-full h-11 px-4 rounded-xl bg-background border border-border text-sm focus:outline-none focus:border-primary/50"
                    />
                  </div>
                </div>
              </div>
            )}

            {step === 1 && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <label className="text-xs font-medium text-muted-foreground">
                    {tf.visaRequired}
                  </label>
                  <select
                    value={form.visa_required}
                    onChange={update('visa_required')}
                    className="w-full h-11 px-4 rounded-xl bg-background border border-border text-sm focus:outline-none focus:border-primary/50"
                  >
                    <option value="">{tw.select}</option>
                    <option value="yes">{tf.yes}</option>
                    <option value="no">{tf.no}</option>
                    <option value="unsure">{tf.notSure}</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-medium text-muted-foreground">
                    {tf.officeRequirement}
                  </label>
                  <select
                    value={form.office_requirement}
                    onChange={update('office_requirement')}
                    className="w-full h-11 px-4 rounded-xl bg-background border border-border text-sm focus:outline-none focus:border-primary/50"
                  >
                    <option value="">{tw.select}</option>
                    <option value="physical">{tf.physicalOffice}</option>
                    <option value="flexi_desk">{tf.flexiDesk}</option>
                    <option value="no_office">{tf.noOffice}</option>
                    <option value="unsure">{tf.notSure}</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-medium text-muted-foreground">
                    {tf.preferredEmirate}
                  </label>
                  <select
                    value={form.preferred_emirate}
                    onChange={update('preferred_emirate')}
                    className="w-full h-11 px-4 rounded-xl bg-background border border-border text-sm focus:outline-none focus:border-primary/50"
                  >
                    <option value="">{tf.noPreference}</option>
                    <option value="dubai">{tf.dubai}</option>
                    <option value="abu_dhabi">{tf.abuDhabi}</option>
                    <option value="sharjah">{tf.sharjah}</option>
                    <option value="ajman">{tf.ajman}</option>
                    <option value="ras_al_khaimah">{tf.rasAlKhaimah}</option>
                    <option value="fujairah">{tf.fujairah}</option>
                    <option value="umm_al_quwain">{tf.ummAlQuwain}</option>
                  </select>
                </div>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-xs font-medium text-muted-foreground">
                      {tf.budgetRange}
                    </label>
                    <select
                      value={form.budget_range}
                      onChange={update('budget_range')}
                      className="w-full h-11 px-4 rounded-xl bg-background border border-border text-sm focus:outline-none focus:border-primary/50"
                    >
                      <option value="">{tw.select}</option>
                      <option value="under_10k">{tf.under10k}</option>
                      <option value="10k_25k">{tf.budget10k25k}</option>
                      <option value="25k_50k">{tf.budget25k50k}</option>
                      <option value="50k_100k">{tf.budget50k100k}</option>
                      <option value="over_100k">{tf.over100k}</option>
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-medium text-muted-foreground">
                      {tf.targetTimeline}
                    </label>
                    <select
                      value={form.target_timeline}
                      onChange={update('target_timeline')}
                      className="w-full h-11 px-4 rounded-xl bg-background border border-border text-sm focus:outline-none focus:border-primary/50"
                    >
                      <option value="">{tw.select}</option>
                      <option value="immediate">{tf.asap}</option>
                      <option value="1_month">{tf.within1Month}</option>
                      <option value="3_months">{tf.within3Months}</option>
                      <option value="6_months">{tf.within6Months}</option>
                      <option value="just_exploring">{tf.justExploring}</option>
                    </select>
                  </div>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <label className="text-xs font-medium text-muted-foreground">{tf.fullName}</label>
                  <input
                    value={form.full_name}
                    onChange={update('full_name')}
                    className="w-full h-11 px-4 rounded-xl bg-background border border-border text-sm focus:outline-none focus:border-primary/50"
                    placeholder={tf.fullNamePlaceholder}
                  />
                </div>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-xs font-medium text-muted-foreground">{tf.email}</label>
                    <input
                      type="email"
                      value={form.email}
                      onChange={update('email')}
                      className="w-full h-11 px-4 rounded-xl bg-background border border-border text-sm focus:outline-none focus:border-primary/50"
                      placeholder="you@example.com"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-medium text-muted-foreground">{tf.phone}</label>
                    <input
                      value={form.phone}
                      onChange={update('phone')}
                      className="w-full h-11 px-4 rounded-xl bg-background border border-border text-sm focus:outline-none focus:border-primary/50"
                      placeholder="+971 5X XXX XXXX"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-medium text-muted-foreground">
                    {tf.preferredContact}
                  </label>
                  <select
                    value={form.preferred_contact_method}
                    onChange={update('preferred_contact_method')}
                    className="w-full h-11 px-4 rounded-xl bg-background border border-border text-sm focus:outline-none focus:border-primary/50"
                  >
                    <option value="email">{tf.contactEmail}</option>
                    <option value="phone">{tf.contactPhone}</option>
                    <option value="whatsapp">{tf.whatsapp}</option>
                  </select>
                </div>
              </div>
            )}

            {/* Navigation */}
            <div className="flex justify-between mt-8 pt-6 border-t border-border/50">
              <button
                onClick={() => setStep((s) => Math.max(0, s - 1))}
                disabled={step === 0}
                className="border border-border px-6 py-2.5 rounded-full text-sm font-medium hover:bg-muted transition-all disabled:opacity-30"
              >
                {tw.nav.back}
              </button>
              {step < 2 ? (
                <button
                  onClick={() => setStep((s) => s + 1)}
                  disabled={!canNext()}
                  className="bg-primary text-primary-foreground px-6 py-2.5 rounded-full text-sm font-medium hover:bg-primary/90 transition-all disabled:opacity-30"
                >
                  {tw.nav.next}
                </button>
              ) : (
                <button
                  onClick={handleSubmit}
                  disabled={!canNext() || loading}
                  className="bg-primary text-primary-foreground px-6 py-2.5 rounded-full text-sm font-medium hover:bg-primary/90 transition-all disabled:opacity-30 glow-button"
                >
                  {loading ? tw.nav.processing : tw.nav.getPlan}
                </button>
              )}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
