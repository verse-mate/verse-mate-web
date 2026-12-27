import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle, ChevronDown } from 'lucide-react';
import ScreenHeader from '@/components/ScreenHeader';
import { vmTokens } from '@/styles/themeStyles';
import { useApp } from '@/contexts/AppContext';
import { postSupportConversation } from '@/lib/support';

type HelpState = 'form' | 'submitting' | 'success' | 'error';

const TOPICS = [
  'Report an App problem',
  'Login/Password',
  'Suggestions and ideas',
  'Other',
];

export default function HelpScreen() {
  const navigate = useNavigate();
  const { state } = useApp();
  const [formState, setFormState] = useState<HelpState>('form');
  const [topic, setTopic] = useState('');
  const [message, setMessage] = useState('');
  const [showTopicPicker, setShowTopicPicker] = useState(false);

  if (!state.isSignedIn) {
    const returnTo = encodeURIComponent('/menu/help');
    navigate(`/login?returnTo=${returnTo}`, { replace: true });
    return null;
  }

  const canSubmit = topic && message.trim().length > 0;

  const handleSubmit = async () => {
    if (!canSubmit) return;
    setFormState('submitting');
    try {
      await postSupportConversation(message.trim(), topic);
      setFormState('success');
    } catch {
      setFormState('error');
    }
  };

  return (
    <div className="flex flex-col h-full" style={{ backgroundColor: vmTokens.commentaryBg }}>
      <ScreenHeader title="Help & Feedback" onBack={() => navigate('/menu')} />

      <div className="page-body">
        {(formState === 'form' || formState === 'error') && (
          <>
            <h2 className="text-[24px] leading-[32px] font-semibold">How can we help?</h2>
            <p className="text-[16px] leading-[24px] mt-2" style={{ color: vmTokens.textSecondary }}>
              Select a topic and tell us what happened. We read every message.
            </p>

            {formState === 'error' && (
              <div role="alert" className="info-card mt-4">
                <p style={{ color: vmTokens.statusError }}>
                  Something went wrong. Please try again.
                </p>
              </div>
            )}

            {/* Topic */}
            <div className="mt-6">
              <span className="field-label">Topic</span>
              <button
                onClick={() => setShowTopicPicker(v => !v)}
                className="field flex items-center justify-between"
              >
                <span style={{ color: topic ? vmTokens.textPrimary : vmTokens.textMuted }}>
                  {topic || 'Select a topic'}
                </span>
                <ChevronDown size={20} color={vmTokens.textSecondary} />
              </button>
              {showTopicPicker && (
                <div className="mt-2 rounded-[14px] overflow-hidden" style={{ backgroundColor: vmTokens.surfaceRaisedBg, border: `1px solid ${vmTokens.surfaceRaisedBorder}` }}>
                  {TOPICS.map(t => (
                    <button
                      key={t}
                      onClick={() => {
                        setTopic(t);
                        setShowTopicPicker(false);
                      }}
                      className="w-full text-left px-4 py-3 text-[16px]"
                      style={{ color: vmTokens.textPrimary }}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Message */}
            <div className="mt-5">
              <label htmlFor="help-message" className="field-label">Your message</label>
              <textarea
                id="help-message"
                value={message}
                onChange={e => setMessage(e.target.value)}
                rows={5}
                className="field"
                placeholder="Describe the issue..."
              />
            </div>
          </>
        )}

        {formState === 'submitting' && (
          <div className="flex-1 flex flex-col items-center justify-center gap-3 pt-24">
            <div className="w-10 h-10 border-2 border-t-transparent rounded-full animate-spin" style={{ borderColor: vmTokens.gold, borderTopColor: 'transparent' }} />
            <p className="text-[14px] mt-3" style={{ color: vmTokens.textTertiary }}>Sending your feedback...</p>
          </div>
        )}

        {formState === 'success' && (
          <div className="flex-1 flex flex-col items-center justify-center pt-20 text-center">
            <CheckCircle size={72} style={{ color: vmTokens.goldText }} strokeWidth={1.5} />
            <p className="text-[20px] leading-[28px] font-semibold mt-5" style={{ color: vmTokens.textPrimary }}>Message sent.</p>
            <p className="text-[16px] leading-[24px] mt-2" style={{ color: vmTokens.textSecondary }}>
              Thanks for reaching out — we read every message and will get back to you if needed.
            </p>
          </div>
        )}
      </div>

      {formState !== 'submitting' && (
        <div className="shrink-0 px-4 pb-6 safe-bottom" style={{ backgroundColor: vmTokens.commentaryBg }}>
          {formState === 'success' ? (
            <button
              onClick={() => navigate('/menu')}
              className="btn-gold btn-wide"
            >
              Done
            </button>
          ) : (
            <button
              onClick={handleSubmit}
              disabled={!canSubmit}
              className="btn-gold btn-wide"
            >
              {formState === 'error' ? 'Try Again' : 'Send'}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
