/**
 * "Your Bible coach", in Class settings (ClassSettings): the coach who reviews
 * the leader's sessions and writes their feedback. Saved as soon as it changes.
 */

import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { GraduationCap } from 'lucide-react';
import { toast } from 'sonner';
import { BIBLE_COACHES, DEFAULT_BIBLE_COACH, saveCoachBibleCoach } from '@/services/coachService';
import { coachKeys } from '@/hooks/useCoach';
import SettingCard from './SettingCard';
import { settingInput } from './settingStyles';
import { FIELD } from './coachPhone';

export default function BibleCoachCard({ initialCoach }: { initialCoach: string }) {
  const queryClient = useQueryClient();
  const [value, setValue] = useState(initialCoach || DEFAULT_BIBLE_COACH);

  useEffect(() => setValue(initialCoach || DEFAULT_BIBLE_COACH), [initialCoach]);

  const mutation = useMutation({
    mutationFn: (coach: string) => saveCoachBibleCoach(coach),
    onSuccess: (saved) => {
      setValue(saved || DEFAULT_BIBLE_COACH);
      queryClient.setQueryData(coachKeys.me, (prev: unknown) =>
        prev && typeof prev === 'object' ? { ...prev, bibleCoach: saved } : prev,
      );
      toast.success('Bible coach saved');
    },
    onError: () => toast.error('Could not save — try again'),
  });

  return (
    <SettingCard
      testId="coach-bible-coach-card"
      icon={GraduationCap}
      title="Your Bible coach"
      labelFor="coach-bible-coach-select"
      why="The coach who reviews your sessions and writes your feedback."
    >
      <select
        id="coach-bible-coach-select"
        value={value}
        onChange={(e) => {
          const next = e.target.value;
          setValue(next);
          mutation.mutate(next);
        }}
        disabled={mutation.isPending}
        data-testid="coach-bible-coach-select"
        className={FIELD}
        style={{ ...settingInput, width: '100%' }}
      >
        {BIBLE_COACHES.map((coach) => (
          <option key={coach} value={coach}>
            {coach}
          </option>
        ))}
      </select>
    </SettingCard>
  );
}
