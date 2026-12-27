import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Heart, Lock, ShieldCheck } from 'lucide-react';
import { SectionLabel } from '@/components/PageParts';
import ScreenHeader from '@/components/ScreenHeader';
import { vmTokens } from '@/styles/themeStyles';

type Cadence = 'monthly' | 'once';

const PRESETS = [10, 25, 50, 100, 250, 500] as const;

export default function GivingScreen() {
  const navigate = useNavigate();
  const [cadence, setCadence] = useState<Cadence>('monthly');
  const [preset, setPreset] = useState<number>(25);
  const [custom, setCustom] = useState('');
  const amount = Number(custom) || preset;

  const mailtoHref = `mailto:info@versemate.org?subject=${encodeURIComponent(
    `${cadence === 'monthly' ? 'Monthly' : 'One-time'} donation — $${amount}`,
  )}&body=${encodeURIComponent(
    `I'd like to give $${amount} ${cadence === 'monthly' ? 'monthly' : 'as a one-time gift'} to support VerseMate.`,
  )}`;

  return (
    <div className="flex flex-col h-full" style={{ backgroundColor: vmTokens.commentaryBg }}>
      <ScreenHeader title="Giving" onBack={() => navigate('/menu')} />

      <div className="page-body">
        <section className="page-section">
          <img src="/images/giving-hero.webp" alt="" className="page-hero" />
          <SectionLabel>Support VerseMate</SectionLabel>
          <p className="page-headline">Help People Everywhere Engage with God's Word</p>
          <p className="page-text">
            Your generosity helps us create resources and tools that make Scripture clear and
            accessible to people worldwide. Every gift makes a direct impact, whether it supports
            the translation of content, improves our technology, or helps us reach new
            communities with the truth of God's Word.
          </p>
        </section>

        <section className="page-section">
          <SectionLabel>Give today</SectionLabel>
          <h1 className="page-headline">Give the Word to the world.</h1>
          <p className="page-text">
            Every gift keeps Scripture free, clear, and accessible for everyone, everywhere.
          </p>

          <div className="mt-8 flex flex-col gap-4">
            <div className="pill-group give-switch">
              {(['monthly', 'once'] as const).map(c => (
                <button
                  key={c}
                  type="button"
                  aria-pressed={cadence === c}
                  onClick={() => setCadence(c)}
                  className={`pill ${cadence === c ? 'active' : ''}`}
                >
                  {c === 'monthly' ? 'Monthly' : 'One-time'}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-3 gap-3">
              {PRESETS.map(v => {
                const selected = !Number(custom) && v === preset;
                return (
                  <button
                    key={v}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => {
                      setPreset(v);
                      setCustom('');
                    }}
                    className={`give-amount ${selected ? 'active' : ''}`}
                  >
                    ${v}
                  </button>
                );
              })}
            </div>

            <label className="relative block">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[16px]" style={{ color: vmTokens.textSecondary }} aria-hidden="true">
                $
              </span>
              <input
                className="field"
                style={{ paddingLeft: 32 }}
                inputMode="numeric"
                maxLength={6}
                value={custom}
                onChange={e => setCustom(e.target.value.replace(/\D/g, ''))}
                placeholder="Other amount"
                aria-label="Other amount in dollars"
                data-testid="giving-custom-amount"
              />
            </label>

            <a href={mailtoHref} className="btn-gold btn-wide">
              <Heart size={20} strokeWidth={2} />
              Give ${amount}
              {cadence === 'monthly' ? ' / month' : ''}
            </a>
          </div>

          <div className="mt-8 flex justify-center gap-6 text-[14px] leading-[20px]" style={{ color: vmTokens.textSecondary }}>
            <span className="inline-flex items-center gap-2">
              <ShieldCheck size={20} strokeWidth={1.5} />
              501(c)(3)
            </span>
            <span className="inline-flex items-center gap-2">
              <Lock size={20} strokeWidth={1.5} />
              Secure
            </span>
          </div>
          <p className="mt-6 text-center text-[14px] leading-[20px]" style={{ color: vmTokens.textMuted }}>
            Tap “Give” and our team will follow up with a secure donation link. Your gift is
            tax-deductible.
          </p>
        </section>
      </div>
    </div>
  );
}
