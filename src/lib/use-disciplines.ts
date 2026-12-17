'use client';

import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { getDisciplineLabel } from '@/lib/formatters';
import type { SportCategory } from '@/types/domain';

export function useDisciplines(includeInactive = false) {
  const query = useQuery({
    queryKey: ['disciplines', includeInactive ? 'all' : 'active'],
    queryFn: async () => {
      const res = await apiClient.get<SportCategory[]>(
        `/disciplines${includeInactive ? '?includeInactive=true' : ''}`,
      );
      return res.data;
    },
    staleTime: 60_000,
  });

  const disciplines = query.data ?? [];

  const labelOf = useMemo(
    () => (key?: string | null) => getDisciplineLabel(key, disciplines),
    [disciplines],
  );

  return {
    ...query,
    disciplines,
    labelOf,
  };
}
