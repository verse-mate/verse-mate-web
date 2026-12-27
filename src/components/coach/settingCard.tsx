/**
 * One setting in Class settings (ClassSettings), in the coaching dashboard's
 * look (dashboardTheme): an icon and a title that labels the field, a line on
 * what it is for, then the field.
 */

import type { CSSProperties, ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { dt } from './dashboardTheme';

export function SettingCard({
  testId,
  icon: Icon,
  title,
  labelFor,
  why,
  children,
}: {
  testId: string;
  icon: LucideIcon;
  title: string;
  /** The field's id: the title is its label. */
  labelFor: string;
  why: string;
  children: ReactNode;
}) {
  return (
    <div data-testid={testId} style={{ background: dt.innerBg, border: `1px solid ${dt.border2}`, borderRadius: 13, padding: 'clamp(16px, 4vw, 20px) clamp(16px, 4vw, 22px)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 6 }}>
        <Icon size={18} style={{ color: dt.gold, flexShrink: 0 }} strokeWidth={1.75} aria-hidden />
        <label htmlFor={labelFor} style={{ fontSize: 15, fontWeight: 700, color: dt.textPrimary }}>
          {title}
        </label>
      </div>
      <p style={{ margin: '0 0 12px', fontSize: 13.5, lineHeight: 1.5, color: dt.textMuted }}>{why}</p>
      {children}
    </div>
  );
}

export const settingInput: CSSProperties = {
  minWidth: 0,
  minHeight: 42,
  boxSizing: 'border-box',
  fontSize: 14,
  padding: '10px 12px',
  border: `1px solid ${dt.inputBorder}`,
  borderRadius: 9,
  background: dt.inputBg,
  color: dt.textPrimary,
  fontFamily: dt.sans,
  outline: 'none',
};

export function settingSave(enabled: boolean): CSSProperties {
  return {
    flex: 'none',
    minHeight: 42,
    background: enabled ? dt.brightGold : dt.barTrack,
    color: enabled ? dt.textPrimary : dt.textLight,
    fontWeight: 700,
    fontSize: 13.5,
    padding: '0 18px',
    borderRadius: 9,
    border: 'none',
    cursor: enabled ? 'pointer' : 'default',
    fontFamily: dt.sans,
  };
}
