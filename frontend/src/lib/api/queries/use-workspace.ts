import { useQuery, QueryClient } from "@tanstack/react-query";
import { workspaceService } from "../services/workspace.service";

/** React Query keys for workspace-scoped queries. */
export const WORKSPACE_KEYS = {
  focus: ["workspace", "focus"] as const,
};

/** Invalidates all focus queries (used after any task/project mutation). */
export function invalidateFocusQueries(queryClient: QueryClient) {
  queryClient.invalidateQueries({ queryKey: WORKSPACE_KEYS.focus });
}

/** Fetches today's single focus task for the current timezone. */
export function useFocusTask() {
  return useQuery({
    queryKey: WORKSPACE_KEYS.focus,
    queryFn: () => workspaceService.getFocusTask(),
  });
}
