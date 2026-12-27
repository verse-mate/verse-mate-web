/**
 * Editable "Affiliated church" card, in Class settings (ClassSettings). Captures
 * the church a leader's Bible study is connected to, so the coaching program
 * can group and report on leaders by congregation.
 */

import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Church } from 'lucide-react';
import { toast } from 'sonner';
import { saveCoachAffiliatedChurch } from '@/services/coachService';
import { coachKeys } from '@/hooks/useCoach';
import SettingCard from './SettingCard';
import { settingInput, settingSave } from './settingStyles';
import { FIELD, TAP } from './coachPhone';

export default function AffiliatedChurchCard({ initialChurch }: { initialChurch: string }) {
  const [value, setValue] = useState(initialChurch);
  const queryClient = useQueryClient();

  // Keep the field in sync if the query refetches a newer stored value.
  useEffect(() => setValue(initialChurch), [initialChurch]);

  const mutation = useMutation({
    mutationFn: (church: string) => saveCoachAffiliatedChurch(church),
    onSuccess: (saved) => {
      setValue(saved);
      queryClient.setQueryData(coachKeys.me, (prev: unknown) =>
        prev && typeof prev === 'object' ? { ...prev, affiliatedChurch: saved } : prev,
      );
      toast.success('Affiliated church saved');
    },
    onError: () => toast.error('Could not save — try again'),
  });

  const dirty = value.trim() !== (initialChurch || '').trim();
  const canSave = dirty && !mutation.isPending;

  return (
    <SettingCard
      testId="coach-church-card"
      icon={Church}
      title="Affiliated church"
      labelFor="coach-church-input"
      why="The church your Bible study is connected to. We use it to group leaders by congregation."
    >
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
        <input
          id="coach-church-input"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="e.g. Austin Ridge Church"
          maxLength={200}
          autoCapitalize="words"
          spellCheck={false}
          data-testid="coach-church-input"
          className={FIELD}
          style={{ ...settingInput, flex: '1 1 200px' }}
        />
        <button
          type="button"
          onClick={() => mutation.mutate(value.trim())}
          disabled={!canSave}
          data-testid="coach-church-save"
          className={TAP}
          style={settingSave(canSave)}
        >
          {mutation.isPending ? 'Saving…' : 'Save'}
        </button>
      </div>
    </SettingCard>
  );
}
