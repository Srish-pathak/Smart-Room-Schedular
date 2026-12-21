import React from 'react';

/**
 * Skeleton placeholders shown while data loads for the first time.
 * They mirror the real page layout (mobile first) so content does not jump when it arrives.
 */
export const Skeleton: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div aria-hidden="true" className={`skeleton rounded-lg ${className}`} />
);

const Card: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = '' }) => (
  <div
    className={`bg-white dark:bg-[#132D26] rounded-2xl border border-[#E2EAE4] dark:border-[#1D453B] p-4 sm:p-5 ${className}`}
  >
    {children}
  </div>
);

const PageHeaderSkeleton = () => (
  <div className="space-y-2">
    <Skeleton className="h-7 w-48 sm:w-64" />
    <Skeleton className="h-4 w-72 max-w-full" />
  </div>
);

export const StatTilesSkeleton: React.FC<{ count?: number }> = ({ count = 4 }) => (
  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
    {Array.from({ length: count }).map((_, i) => (
      <Card key={i} className="space-y-2.5">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-7 w-12" />
        <Skeleton className="h-3 w-20" />
      </Card>
    ))}
  </div>
);

export const RoomCardsSkeleton: React.FC<{ count?: number }> = ({ count = 6 }) => (
  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
    {Array.from({ length: count }).map((_, i) => (
      <div
        key={i}
        className="bg-white dark:bg-[#132D26] rounded-2xl border border-[#E2EAE4] dark:border-[#1D453B] overflow-hidden"
      >
        <Skeleton className="h-36 w-full rounded-none" />
        <div className="p-4 space-y-3">
          <Skeleton className="h-5 w-3/4" />
          <Skeleton className="h-3.5 w-1/2" />
          <div className="flex gap-1.5">
            <Skeleton className="h-5 w-14 rounded-full" />
            <Skeleton className="h-5 w-16 rounded-full" />
            <Skeleton className="h-5 w-12 rounded-full" />
          </div>
          <Skeleton className="h-10 w-full rounded-xl" />
        </div>
      </div>
    ))}
  </div>
);

export const ListSkeleton: React.FC<{ rows?: number }> = ({ rows = 5 }) => (
  <Card className="divide-y divide-[#E2EAE4] dark:divide-[#1D453B] p-0 sm:p-0">
    {Array.from({ length: rows }).map((_, i) => (
      <div key={i} className="flex items-center gap-3 p-4">
        <Skeleton className="h-10 w-10 rounded-xl shrink-0" />
        <div className="flex-1 space-y-2 min-w-0">
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-3 w-1/2" />
        </div>
        <Skeleton className="h-6 w-16 rounded-full shrink-0" />
      </div>
    ))}
  </Card>
);

const ScheduleSkeleton = () => (
  <Card className="space-y-3">
    <div className="flex gap-2 overflow-hidden">
      {Array.from({ length: 7 }).map((_, i) => (
        <Skeleton key={i} className="h-14 w-12 shrink-0 rounded-xl" />
      ))}
    </div>
    {Array.from({ length: 6 }).map((_, i) => (
      <div key={i} className="flex gap-3 items-center">
        <Skeleton className="h-4 w-12 shrink-0" />
        <Skeleton className={`h-10 rounded-xl ${i % 2 ? 'w-2/3' : 'w-full'}`} />
      </div>
    ))}
  </Card>
);

export type PageSkeletonVariant = 'home' | 'rooms' | 'schedule' | 'book' | 'bookings' | 'ai' | 'admin';

export const PageSkeleton: React.FC<{ variant: PageSkeletonVariant }> = ({ variant }) => (
  <div className="space-y-5 sm:space-y-6" role="status" aria-live="polite" aria-busy="true">
    <span className="sr-only">Loading…</span>
    <PageHeaderSkeleton />
    {variant === 'home' && (
      <>
        <StatTilesSkeleton />
        <RoomCardsSkeleton count={3} />
      </>
    )}
    {variant === 'rooms' && (
      <>
        <Card className="flex flex-col sm:flex-row gap-2.5">
          <Skeleton className="h-11 flex-1 rounded-xl" />
          <Skeleton className="h-11 sm:w-40 rounded-xl" />
        </Card>
        <RoomCardsSkeleton />
      </>
    )}
    {variant === 'schedule' && <ScheduleSkeleton />}
    {(variant === 'book' || variant === 'ai') && (
      <Card className="space-y-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="space-y-1.5">
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="h-11 w-full rounded-xl" />
          </div>
        ))}
        <Skeleton className="h-11 w-full sm:w-48 rounded-xl" />
      </Card>
    )}
    {variant === 'bookings' && <ListSkeleton />}
    {variant === 'admin' && (
      <>
        <StatTilesSkeleton />
        <ListSkeleton rows={4} />
      </>
    )}
  </div>
);
