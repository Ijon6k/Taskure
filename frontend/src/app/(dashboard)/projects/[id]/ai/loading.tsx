import { Skeleton } from "@/components/ui/skeleton";

export default function AILoading() {
  return (
    <div className="flex-1 flex flex-col items-center justify-center p-6 bg-surface-l0 min-h-[60vh]">
      <div className="flex flex-col items-center gap-3">
        <Skeleton className="w-10 h-10 rounded-md" />
        <Skeleton className="h-4 w-28 rounded-md" />
        <Skeleton className="h-3 w-40 rounded-md" />
      </div>
    </div>
  );
}
