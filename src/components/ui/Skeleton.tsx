import React from 'react';

interface SkeletonProps {
  className?: string;
}

/**
 * Reusable theme-aware skeleton block for Charcoal Pine & Warm Sand (Light/Dark Mode).
 */
export function Skeleton({ className = '' }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={`bg-[var(--nc-elevated)] animate-pulse rounded-lg ${className}`}
    />
  );
}

export default Skeleton;
