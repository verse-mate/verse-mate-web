/**
 * Web port of verse-mate-mobile/components/account/DeleteAccountPasswordModal.tsx.
 * Light-themed (white card) modal — matches mobile pixel-faithfully.
 */

import { AlertCircle, Eye, EyeOff, Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { vmTokens } from '@/styles/themeStyles';

interface DeleteAccountPasswordModalProps {
  visible: boolean;
  onCancel: () => void;
  onConfirm: (password: string) => void;
  isLoading: boolean;
  error?: string;
  passwordOptional?: boolean;
}

const overlayStyle: React.CSSProperties = {
  position: 'fixed',
  inset: 0,
  background: 'rgba(0,0,0,0.5)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  padding: 20,
  zIndex: 1000,
};

const modalStyle: React.CSSProperties = {
  background: vmTokens.surfaceRaisedBg,
  borderRadius: 12,
  padding: 20,
  width: '100%',
  maxWidth: 400,
  boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1), 0 10px 10px -5px rgba(0,0,0,0.04)',
};

const titleStyle: React.CSSProperties = {
  fontSize: 20,
  fontWeight: 700,
  color: vmTokens.textPrimary,
  textAlign: 'center',
  marginBottom: 8,
};

const subtitleStyle: React.CSSProperties = {
  fontSize: 14,
  color: vmTokens.textSecondary,
  textAlign: 'center',
  marginBottom: 20,
};

const inputContainerStyle: React.CSSProperties = {
  position: 'relative',
  marginBottom: 12,
};

const baseInputStyle: React.CSSProperties = {
  width: '100%',
  border: '1px solid var(--float-field-border)',
  borderRadius: 8,
  padding: '12px 48px 12px 16px',
  fontSize: 16,
  color: vmTokens.textPrimary,
  background: vmTokens.surfaceRaisedBg,
  boxSizing: 'border-box',
  outline: 'none',
};

const eyeButtonStyle: React.CSSProperties = {
  position: 'absolute',
  right: 8,
  top: '50%',
  transform: 'translateY(-50%)',
  background: 'none',
  border: 'none',
  cursor: 'pointer',
  padding: 8,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
};

const errorContainerStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  background: 'rgba(239,83,80,0.12)',
  padding: '8px 12px',
  borderRadius: 6,
  marginBottom: 12,
};

const errorTextStyle: React.CSSProperties = {
  fontSize: 14,
  color: vmTokens.statusError,
  marginLeft: 6,
  flex: 1,
};

const buttonContainerStyle: React.CSSProperties = {
  display: 'flex',
  gap: 12,
  marginTop: 8,
};

const cancelButtonStyle: React.CSSProperties = {
  flex: 1,
  background: 'var(--control-bg)',
  color: vmTokens.textPrimary,
  padding: '12px 20px',
  border: 'none',
  borderRadius: 8,
  fontSize: 16,
  fontWeight: 600,
  cursor: 'pointer',
};

const deleteButtonStyle: React.CSSProperties = {
  flex: 1,
  background: vmTokens.statusError,
  color: vmTokens.surfaceRaisedBg,
  padding: '12px 20px',
  border: 'none',
  borderRadius: 8,
  fontSize: 16,
  fontWeight: 600,
  cursor: 'pointer',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  minHeight: 48,
};

export function DeleteAccountPasswordModal({
  visible,
  onCancel,
  onConfirm,
  passwordOptional = false,
  isLoading,
  error,
}: DeleteAccountPasswordModalProps) {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    if (!visible) {
      setPassword('');
      setShowPassword(false);
    }
  }, [visible]);

  useEffect(() => {
    if (!visible) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isLoading) onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [visible, isLoading, onCancel]);

  if (!visible) return null;

  const handleConfirm = () => {
    if (passwordOptional || password.trim()) onConfirm(password);
  };

  const disabled = isLoading || (!passwordOptional && !password.trim());

  return (
    <div
      style={overlayStyle}
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-password-title"
      onClick={() => {
        if (!isLoading) onCancel();
      }}
    >
      <div style={modalStyle} onClick={(e) => e.stopPropagation()}>
        <h2 id="delete-password-title" style={titleStyle}>
          Verify Your Password
        </h2>
        <p style={subtitleStyle}>Enter your password to confirm account deletion</p>
        {passwordOptional ? (
          <p style={subtitleStyle}>
            If you sign in with Google or Apple and never set a password, leave this empty.
          </p>
        ) : null}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!disabled) handleConfirm();
          }}
        >
          <div style={inputContainerStyle}>
            <input
              type={showPassword ? 'text' : 'password'}
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoCapitalize="none"
              autoCorrect="off"
              autoFocus
              disabled={isLoading}
              aria-label="Password"
              data-testid="delete-account-password-input"
              style={{
                ...baseInputStyle,
                borderColor: error ? vmTokens.statusError : 'var(--float-field-border)',
              }}
            />
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              disabled={isLoading}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              style={eyeButtonStyle}
            >
              {showPassword ? (
                <EyeOff size={20} color={vmTokens.textSecondary} />
              ) : (
                <Eye size={20} color={vmTokens.textSecondary} />
              )}
            </button>
          </div>

          {error && (
            <div style={errorContainerStyle}>
              <AlertCircle size={16} color={vmTokens.statusError} />
              <span style={errorTextStyle}>{error}</span>
            </div>
          )}

          <div style={buttonContainerStyle}>
            <button
              type="button"
              onClick={onCancel}
              disabled={isLoading}
              style={{ ...cancelButtonStyle, opacity: isLoading ? 0.5 : 1 }}
              aria-label="Cancel"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={disabled}
              aria-label="Delete account"
              style={{ ...deleteButtonStyle, opacity: disabled ? 0.5 : 1 }}
            >
              {isLoading ? (
                <Loader2 size={20} color="#ffffff" className="animate-spin" />
              ) : (
                'Delete Account'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
