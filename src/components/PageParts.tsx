import type { ReactNode } from 'react';

/** The grey label over a group on a page, as in the mobile app. */
export function SectionLabel({ children }: { children: ReactNode }) {
  return <h2 className="section-label">{children}</h2>;
}

/** What a list page shows while it has nothing to list. */
export function EmptyState({
  icon,
  title,
  text,
  action,
  testId,
}: {
  icon: ReactNode;
  title: string;
  text: string;
  action?: { label: string; onClick: () => void; testId?: string };
  testId?: string;
}) {
  return (
    <div className="empty-state" data-testid={testId}>
      {icon}
      <h2>{title}</h2>
      <p>{text}</p>
      {action && (
        <button type="button" className="btn-gold" onClick={action.onClick} data-testid={action.testId}>
          {action.label}
        </button>
      )}
    </div>
  );
}

export function Switch({
  value,
  onChange,
  label,
  testId,
}: {
  value: boolean;
  onChange: (v: boolean) => void;
  label: string;
  testId?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={value}
      aria-label={label}
      data-testid={testId}
      className="vm-switch"
      onClick={() => onChange(!value)}
    >
      <span />
    </button>
  );
}
