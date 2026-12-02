"use client";

import { useQuery } from "@tanstack/react-query";
import { apiClient } from "../client";

export interface ContextSourceStatus {
  source_id: string;
  context_type: string;
  chunk_count: number;
  embedded_count: number;
  last_indexed_at: string;
}

export function useProjectContextStatus(projectId?: string) {
  return useQuery({
    queryKey: ["project-context-status", projectId],
    queryFn: async () => {
      const { data } = await apiClient.get<ContextSourceStatus[]>(
        `/projects/${projectId}/contexts/status`
      );
      return data ?? [];
    },
    enabled: Boolean(projectId),
    staleTime: 10_000,
    refetchInterval: 20_000,
  });
}

