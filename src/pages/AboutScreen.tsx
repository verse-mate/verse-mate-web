import { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { SectionLabel } from '@/components/PageParts';
import ScreenHeader from '@/components/ScreenHeader';
import type { BibleVersionInfo } from '@/constants/bible-versions';
import { fetchBibleVersions } from '@/services/bibleService';
import { vmTokens } from '@/styles/themeStyles';

// CC BY / CC BY-SA versions carry an attribution obligation: their credit
// line must be shown wherever the text is displayed.
function requiresAttribution(v: BibleVersionInfo): boolean {
  return !!v.attribution && /^cc by/i.test(v.license || '');
}

export default function AboutScreen() {
  const navigate = useNavigate();
  const [attributedVersions, setAttributedVersions] = useState<BibleVersionInfo[]>([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const versions = await fetchBibleVersions();
      if (!cancelled) setAttributedVersions(versions.filter(requiresAttribution));
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="flex flex-col h-full" style={{ backgroundColor: vmTokens.commentaryBg }}>
      <ScreenHeader title="About" onBack={() => navigate('/menu')} />

      <div className="page-body">
        <section className="page-section">
          <img src="/images/about-hero-1.webp" alt="" className="page-hero" />
          <h1 className="page-headline">
            Built by Believers.<br />
            Guided by the Word.
          </h1>
          <p className="page-text">
            VerseMate is a nonprofit organization on a mission to make the Bible easier to
            understand, study, and love — for everyone, everywhere.
          </p>
          <p className="page-text">
            We are developers, translators, and believers from around the world, united by one
            calling: to help more people connect with God through His Word.
          </p>
          <p className="page-text">
            To make the Word of God easy to understand, deeply accessible, and free to everyone
            — so more people around the world can encounter Scripture, grow in faith, and walk
            closer with Christ.
          </p>
        </section>

        <section className="page-section">
          <img src="/images/about-hero-2.webp" alt="" className="page-hero" loading="lazy" />
          <h2 className="page-headline">Illuminating God's Word for Everyone</h2>
          <p className="page-text">
            We believe the Bible isn't just for scholars or clergy — it's for everyone. Whether
            you're discovering Scripture for the first time or leading a study group, VerseMate
            helps illuminate God's Word for real understanding and lasting transformation.
          </p>
        </section>

        {/* Bible translation credits — required by the CC BY / CC BY-SA
            licenses of the open translations we display. The list is driven by
            GET /bible/versions (attribution backfilled from the static catalog
            when the API hasn't populated it yet). Public-domain versions carry
            no obligation and are intentionally omitted. */}
        {attributedVersions.length > 0 && (
          <section data-testid="about-translation-credits" className="page-section">
            <SectionLabel>Bible Translations</SectionLabel>
            <p className="text-[14px] leading-[20px]" style={{ color: vmTokens.textSecondary }}>
              Some translations are used under Creative Commons licenses, which
              require attribution:
            </p>
            <ul style={{ listStyle: 'none', padding: 0, margin: '10px 0 0' }}>
              {attributedVersions.map((v) => (
                <li
                  key={v.key}
                  data-testid={`translation-credit-${v.key.toLowerCase()}`}
                  style={{ fontFamily: 'var(--font-ui)', fontSize: 14, lineHeight: '20px', color: vmTokens.textSecondary, marginTop: 8 }}
                >
                  {v.attribution}
                  {v.licenseUrl && (
                    <>
                      {' '}
                      <a
                        href={v.licenseUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ color: vmTokens.goldText, textDecoration: 'none' }}
                      >
                        License
                      </a>
                    </>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Legal + Contact links — issue #49.
            Privacy Policy and Terms of Service are required by App Store /
            Google Play / GDPR / CCPA. URLs point to the canonical pages on
            versemate.org (the marketing/info site); update if those move. */}
        <div className="page-section">
          <nav
            aria-label="Legal and contact"
            style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 24, marginBottom: 32 }}
          >
            <a
              href="https://versemate.org/privacy"
              target="_blank"
              rel="noopener noreferrer"
              data-testid="about-privacy-link"
              style={{ fontFamily: 'var(--font-ui)', fontSize: 14, lineHeight: '20px', color: vmTokens.goldText, textDecoration: 'none' }}
            >
              Privacy Policy
            </a>
            <a
              href="https://versemate.org/terms"
              target="_blank"
              rel="noopener noreferrer"
              data-testid="about-terms-link"
              style={{ fontFamily: 'var(--font-ui)', fontSize: 14, lineHeight: '20px', color: vmTokens.goldText, textDecoration: 'none' }}
            >
              Terms of Service
            </a>
            <Link
              to="/menu/help"
              data-testid="about-contact-link"
              style={{ fontFamily: 'var(--font-ui)', fontSize: 14, lineHeight: '20px', color: vmTokens.goldText, textDecoration: 'none' }}
            >
              Contact
            </Link>
          </nav>
          <p className="text-center text-[14px] leading-[20px]" style={{ color: vmTokens.textMuted }}>
            VerseMate · Version 1.0
          </p>
          <p className="mt-4 text-center text-[14px] leading-[20px]" style={{ color: vmTokens.textMuted, letterSpacing: '0.08em' }}>
            SB · AC · AM · AZ · SZ · VB · VK · VK · AT
          </p>
        </div>
      </div>
    </div>
  );
}
