import { useQuery } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';
import { product } from '../product';

export type Passage = { label: string; href: string };

export type Invitation = {
  host: { first_name: string; hidden: boolean };
  plan: { slug: string; title: string; duration_days: number; cover: string };
  start_date: string;
  today: string;
  people_count: number;
  full: boolean;
  day_one: { title: string | null; devotional: string | null; credit: string | null; passages: Passage[] };
};

export class Unavailable extends Error {}

export const useInvitation = () =>
  useQuery({
    queryKey: ['noticket-93-design', window.location.pathname],
    retry: false,
    staleTime: Number.POSITIVE_INFINITY,
    queryFn: async (): Promise<Invitation> => {
      const response = await fetch(`${product.apiBase(window.location.origin)}/plan-invitations/k7Qm2xTr9A`);
      if (response.status === 404) throw new Unavailable();
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.json();
    },
  });

const PHONE = '(max-width: 640px)';

export const useIsPhone = () =>
  useSyncExternalStore(
    (notify) => {
      const query = window.matchMedia(PHONE);
      query.addEventListener('change', notify);
      return () => query.removeEventListener('change', notify);
    },
    () => window.matchMedia(PHONE).matches,
  );

export const media = (file: string) => `${import.meta.env.BASE_URL.replace(/\/$/, '')}/prototype-media/noticket-93-design/${file}`;
