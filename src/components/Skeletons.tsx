import React from 'react';
import { Skeleton } from './ui/Skeleton';

export { Skeleton };

const ShimmerBlock = Skeleton;

export function AppShellSkeleton() {
  return (
    <div className="min-h-screen bg-[#0F1012] flex font-sans overflow-x-hidden" id="app-shell-skeleton">
      {/* Sidebar rail/panel placeholder */}
      <div className="hidden md:flex w-[76px] xl:w-[260px] flex-shrink-0 bg-[#181A1F] border-r border-white/10 p-3 xl:p-4 flex-col gap-4">
        <div className="flex items-center gap-2.5 pb-3 border-b border-white/10 justify-center xl:justify-start">
          <ShimmerBlock className="w-9 h-9 rounded-xl flex-shrink-0" />
          <div className="hidden xl:block space-y-1.5">
            <ShimmerBlock className="w-20 h-3.5" />
            <ShimmerBlock className="w-16 h-2.5" />
          </div>
        </div>
        <ShimmerBlock className="w-full h-11 rounded-xl" />
        <div className="space-y-2 pt-1">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <ShimmerBlock key={i} className="w-full h-10 rounded-xl" />
          ))}
        </div>
      </div>

      {/* Main area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar pill placeholder matching App.tsx */}
        <div className="px-4 sm:px-6 lg:px-8 pt-3 sm:pt-4">
          <div className="h-14 bg-[#181A1F] border border-white/10 rounded-2xl px-4 sm:px-5 flex items-center justify-between gap-3 max-w-[1400px] w-full mx-auto">
            <div className="flex items-center gap-2.5 min-w-0">
              <ShimmerBlock className="w-8 h-8 rounded-xl md:hidden flex-shrink-0" />
              <ShimmerBlock className="w-20 sm:w-24 h-4" />
              <ShimmerBlock className="hidden sm:block w-28 h-4" />
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              <ShimmerBlock className="w-20 sm:w-24 h-7 rounded-full" />
              <ShimmerBlock className="w-9 h-9 rounded-xl" />
              <ShimmerBlock className="w-9 h-9 rounded-xl" />
            </div>
          </div>
        </div>

        <div className="p-4 sm:p-6 lg:p-8 max-w-[1400px] w-full mx-auto flex-1 min-w-0">
          <POSTerminalSkeleton />
        </div>
      </div>
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-5 font-sans w-full min-w-0" id="dashboard-skeleton">
      {/* Header */}
      <div className="space-y-1.5">
        <ShimmerBlock className="w-32 max-w-full h-6" />
        <ShimmerBlock className="w-56 max-w-full h-3.5" />
      </div>

      {/* 5 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="bg-[#181A1F] border border-white/10 rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <ShimmerBlock className="w-24 h-3" />
              <ShimmerBlock className="w-7 h-7 rounded-lg flex-shrink-0" />
            </div>
            <ShimmerBlock className="w-28 h-6" />
            <ShimmerBlock className="w-20 h-3" />
          </div>
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-[#181A1F] border border-white/10 rounded-2xl p-5 sm:p-6 min-h-[320px] flex flex-col justify-between min-w-0">
          <div className="flex flex-wrap justify-between items-center gap-3 border-b border-white/10 pb-3">
            <ShimmerBlock className="w-36 h-4" />
            <ShimmerBlock className="w-40 max-w-full h-7 rounded-lg" />
          </div>
          <div className="flex-1 flex items-end gap-2 sm:gap-3 pt-6 pb-2">
            {[28, 45, 36, 62, 54, 78, 65, 88].map((_, idx) => (
              <ShimmerBlock key={idx} className="flex-1 h-24 rounded-t-lg" />
            ))}
          </div>
          <ShimmerBlock className="w-48 max-w-full h-3 mt-3" />
        </div>

        <div className="bg-[#181A1F] border border-white/10 rounded-2xl p-5 sm:p-6 min-h-[320px] flex flex-col justify-between min-w-0">
          <div className="border-b border-white/10 pb-3">
            <ShimmerBlock className="w-36 h-4" />
          </div>
          <div className="flex flex-col items-center justify-center py-4 space-y-4">
            <ShimmerBlock className="w-28 h-28 sm:w-32 sm:h-32 rounded-full" />
            <div className="w-full space-y-2">
              <ShimmerBlock className="w-full h-6" />
              <ShimmerBlock className="w-full h-6" />
            </div>
          </div>
        </div>
      </div>

      {/* Operational Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {[1, 2, 3].map((i) => (
          <div key={i} className="bg-[#181A1F] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-4 min-h-[200px]">
            <ShimmerBlock className="w-36 h-4" />
            <ShimmerBlock className="w-full h-16 rounded-xl" />
            <ShimmerBlock className="w-full h-10 rounded-xl" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function POSTerminalSkeleton() {
  return (
    <div className="flex-1 flex flex-col md:flex-row gap-4 lg:gap-6 h-full max-w-[1400px] mx-auto w-full min-w-0 font-sans" id="pos-terminal-skeleton">
      {/* Left: Catalog */}
      <div className="flex-1 min-w-0 space-y-5">
        <ShimmerBlock className="w-full h-12 rounded-xl" />
        <div className="flex flex-wrap justify-between items-center gap-3">
          <div className="space-y-1.5 min-w-0 flex-1">
            <ShimmerBlock className="w-36 max-w-full h-4" />
            <ShimmerBlock className="w-48 max-w-full h-3" />
          </div>
          <div className="flex gap-2 flex-shrink-0">
            <ShimmerBlock className="w-24 h-10 rounded-xl" />
            <ShimmerBlock className="w-24 h-10 rounded-xl" />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="bg-[#181A1F] border border-white/10 rounded-2xl p-4 min-h-[164px] flex flex-col justify-between">
              <div className="space-y-2.5">
                <div className="flex justify-between">
                  <ShimmerBlock className="w-8 h-8 rounded-xl" />
                  <ShimmerBlock className="w-16 h-5 rounded-full" />
                </div>
                <ShimmerBlock className="w-3/4 h-4" />
                <ShimmerBlock className="w-full h-3" />
              </div>
              <div className="flex justify-between items-center pt-2">
                <ShimmerBlock className="w-20 h-4" />
                <ShimmerBlock className="w-9 h-9 rounded-xl" />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Right: Cart Panel */}
      <div className="hidden md:flex w-[320px] lg:w-[380px] flex-shrink-0 bg-[#181A1F] border border-white/10 rounded-2xl p-4 flex-col justify-between min-h-[520px]">
        <div className="space-y-3 border-b border-white/10 pb-4">
          <ShimmerBlock className="w-40 h-4" />
          <ShimmerBlock className="w-24 h-5 rounded-md" />
        </div>
        <div className="flex-1 py-6 space-y-3">
          <ShimmerBlock className="w-full h-14 rounded-xl" />
          <ShimmerBlock className="w-full h-14 rounded-xl" />
        </div>
        <div className="space-y-3 border-t border-white/10 pt-4">
          <ShimmerBlock className="w-full h-10 rounded-xl" />
          <ShimmerBlock className="w-full h-12 rounded-xl" />
        </div>
      </div>
    </div>
  );
}

export function QueueSkeleton() {
  return (
    <div className="space-y-5 font-sans w-full min-w-0" id="queue-skeleton">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <div className="space-y-1.5 min-w-0 flex-1">
          <ShimmerBlock className="w-48 max-w-full h-6" />
          <ShimmerBlock className="w-64 max-w-full h-3.5" />
        </div>
        <div className="flex gap-2 flex-shrink-0">
          <ShimmerBlock className="w-20 h-7 rounded-full" />
          <ShimmerBlock className="w-20 h-7 rounded-full" />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="bg-[#181A1F] border border-white/10 rounded-2xl p-4 flex items-center gap-3 min-w-0">
            <ShimmerBlock className="w-11 h-11 rounded-xl flex-shrink-0" />
            <div className="space-y-2 flex-1 min-w-0">
              <ShimmerBlock className="w-24 max-w-full h-4" />
              <ShimmerBlock className="w-36 max-w-full h-3" />
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-[#181A1F] border border-white/10 rounded-2xl p-5 space-y-4">
          <ShimmerBlock className="w-40 max-w-full h-4" />
          <ShimmerBlock className="w-full h-10 rounded-xl" />
          <ShimmerBlock className="w-full h-10 rounded-xl" />
          <ShimmerBlock className="w-full h-10 rounded-xl" />
          <ShimmerBlock className="w-full h-12 rounded-xl" />
        </div>
        <div className="lg:col-span-2 bg-[#181A1F] border border-white/10 rounded-2xl p-5 space-y-3 min-w-0">
          <div className="flex flex-wrap justify-between items-center gap-2 border-b border-white/10 pb-3">
            <ShimmerBlock className="w-40 max-w-full h-4" />
            <ShimmerBlock className="w-24 h-8 rounded-xl" />
          </div>
          {[1, 2, 3].map((i) => (
            <ShimmerBlock key={i} className="w-full h-20 rounded-2xl" />
          ))}
        </div>
      </div>
    </div>
  );
}

export function CustomerDBSkeleton() {
  return (
    <div className="space-y-5 font-sans w-full min-w-0" id="customer-db-skeleton">
      {/* Header card */}
      <div className="bg-[#181A1F] border border-white/10 rounded-2xl p-5 flex flex-wrap justify-between items-center gap-4">
        <div className="space-y-2 min-w-0 flex-1">
          <ShimmerBlock className="w-48 max-w-full h-5" />
          <ShimmerBlock className="w-64 max-w-full h-3" />
        </div>
        <ShimmerBlock className="w-32 h-9 rounded-xl flex-shrink-0" />
      </div>

      {/* 4 stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="bg-[#181A1F] border border-white/10 rounded-2xl p-4 sm:p-5 flex items-center gap-3 sm:gap-4 min-w-0">
            <ShimmerBlock className="w-10 h-10 rounded-xl flex-shrink-0" />
            <div className="space-y-2 flex-1 min-w-0">
              <ShimmerBlock className="w-16 max-w-full h-3" />
              <ShimmerBlock className="w-12 max-w-full h-5" />
            </div>
          </div>
        ))}
      </div>

      {/* Main Table Card */}
      <div className="bg-[#181A1F] border border-white/10 rounded-2xl overflow-hidden">
        <div className="p-4 border-b border-white/10 bg-[#181A1F] flex flex-wrap items-center justify-between gap-3">
          <ShimmerBlock className="w-full sm:w-64 h-9 rounded-xl" />
          <ShimmerBlock className="w-24 h-7 rounded-xl" />
        </div>
        <div className="divide-y divide-white/10">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="py-4 px-4 sm:px-6 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <ShimmerBlock className="w-9 h-9 rounded-full flex-shrink-0" />
                <div className="space-y-1.5 min-w-0">
                  <ShimmerBlock className="w-28 sm:w-32 h-3.5" />
                  <ShimmerBlock className="w-20 h-2.5" />
                </div>
              </div>
              <ShimmerBlock className="hidden sm:block w-24 h-3.5" />
              <ShimmerBlock className="hidden md:block w-20 h-3.5" />
              <ShimmerBlock className="w-16 h-5 rounded-md flex-shrink-0" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function ServiceCatalogSkeleton() {
  return (
    <div className="space-y-5 font-sans w-full min-w-0" id="service-catalog-skeleton">
      <div className="bg-[#181A1F] border border-white/10 rounded-2xl p-5 flex flex-wrap justify-between items-center gap-3">
        <div className="space-y-2 min-w-0 flex-1">
          <ShimmerBlock className="w-40 max-w-full h-5" />
          <ShimmerBlock className="w-56 max-w-full h-3" />
        </div>
        <ShimmerBlock className="w-32 h-9 rounded-xl flex-shrink-0" />
      </div>

      <div className="flex flex-wrap justify-between items-center gap-3 border-b border-white/10 pb-3">
        <div className="flex flex-wrap gap-3">
          {[1, 2, 3, 4].map((i) => (
            <ShimmerBlock key={i} className="w-16 sm:w-20 h-4" />
          ))}
        </div>
        <ShimmerBlock className="w-full sm:w-52 h-9 rounded-xl" />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div key={i} className="bg-[#181A1F] border border-white/10 rounded-2xl p-6 space-y-4">
            <ShimmerBlock className="w-20 h-5 rounded-md" />
            <ShimmerBlock className="w-3/4 h-4" />
            <ShimmerBlock className="w-full h-3" />
            <div className="flex justify-between pt-3 border-t border-white/10">
              <ShimmerBlock className="w-24 h-6 rounded-md" />
              <ShimmerBlock className="w-20 h-4" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AppointmentsSkeleton() {
  return (
    <div className="space-y-5 font-sans w-full min-w-0" id="appointments-skeleton">
      <div className="bg-[#181A1F] border border-white/10 rounded-2xl p-5 flex flex-wrap justify-between items-center gap-4">
        <div className="space-y-2 min-w-0 flex-1">
          <ShimmerBlock className="w-48 max-w-full h-5" />
          <ShimmerBlock className="w-64 max-w-full h-3" />
        </div>
        <div className="flex flex-wrap gap-2">
          <ShimmerBlock className="w-28 h-9 rounded-xl" />
          <ShimmerBlock className="w-32 h-9 rounded-xl" />
        </div>
      </div>

      <div className="bg-[#181A1F] border border-white/10 rounded-2xl overflow-hidden">
        <div className="grid grid-cols-4 border-b border-white/10 bg-[#181A1F] p-4 gap-3">
          {[1, 2, 3, 4].map((i) => (
            <ShimmerBlock key={i} className="w-full max-w-[96px] h-4 mx-auto" />
          ))}
        </div>
        <div className="p-4 space-y-4">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="flex items-center gap-3 sm:gap-4">
              <ShimmerBlock className="w-12 sm:w-14 h-4 flex-shrink-0" />
              <ShimmerBlock className="flex-1 h-14 rounded-xl" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function UserTableRowsSkeleton() {
  return (
    <div className="divide-y divide-white/10" id="user-table-rows-skeleton">
      {[1, 2, 3, 4].map((i) => (
        <div key={i} className="py-4 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <ShimmerBlock className="w-9 h-9 rounded-full flex-shrink-0" />
            <ShimmerBlock className="w-28 sm:w-32 h-3.5" />
          </div>
          <ShimmerBlock className="hidden sm:block w-20 h-3.5" />
          <ShimmerBlock className="hidden md:block w-36 h-3.5" />
          <ShimmerBlock className="w-20 sm:w-24 h-6 rounded-md flex-shrink-0" />
          <ShimmerBlock className="hidden sm:block w-16 h-5 rounded-md flex-shrink-0" />
        </div>
      ))}
    </div>
  );
}

export function UserManagementSkeleton() {
  return (
    <div className="space-y-5 font-sans w-full min-w-0" id="user-management-skeleton">
      <div className="bg-[#181A1F] border border-white/10 rounded-2xl p-5 flex flex-wrap justify-between items-center gap-3">
        <div className="space-y-2 min-w-0 flex-1">
          <ShimmerBlock className="w-48 max-w-full h-5" />
          <ShimmerBlock className="w-64 max-w-full h-3" />
        </div>
        <ShimmerBlock className="w-32 h-9 rounded-xl flex-shrink-0" />
      </div>
      <div className="flex flex-wrap gap-3 border-b border-white/10 pb-2.5">
        <ShimmerBlock className="w-28 h-4" />
        <ShimmerBlock className="w-36 h-4" />
      </div>
      <div className="bg-[#181A1F] border border-white/10 rounded-2xl overflow-hidden">
        <div className="p-4 border-b border-white/10 bg-[#181A1F] flex flex-wrap justify-between gap-3">
          <ShimmerBlock className="w-full sm:w-60 h-9 rounded-xl" />
          <ShimmerBlock className="w-24 h-7 rounded-xl" />
        </div>
        <UserTableRowsSkeleton />
      </div>
    </div>
  );
}

export function QueueInspectorSkeleton() {
  return (
    <div className="bg-[#181A1F] border border-white/10 rounded-2xl overflow-hidden font-sans w-full min-w-0" id="queue-inspector-skeleton">
      <div className="px-5 sm:px-6 py-4 border-b border-white/10 flex flex-wrap justify-between items-center gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <ShimmerBlock className="w-10 h-10 rounded-xl flex-shrink-0" />
          <div className="space-y-1.5 min-w-0">
            <ShimmerBlock className="w-32 max-w-full h-4" />
            <ShimmerBlock className="w-48 max-w-full h-3" />
          </div>
        </div>
        <ShimmerBlock className="w-32 h-10 rounded-xl flex-shrink-0" />
      </div>
      <div className="px-5 sm:px-6 py-3 border-b border-white/10 bg-[#181A1F] flex flex-wrap gap-3">
        <ShimmerBlock className="w-24 h-4" />
        <ShimmerBlock className="w-24 h-4" />
        <ShimmerBlock className="w-24 h-4" />
      </div>
      <div className="p-5 sm:p-6">
        <ShimmerBlock className="w-full h-36 rounded-2xl" />
      </div>
    </div>
  );
}

export function TransactionHistorySkeleton() {
  return (
    <div className="space-y-5 font-sans w-full min-w-0" id="transaction-history-skeleton">
      <div className="bg-[#181A1F] border border-white/10 rounded-2xl p-5 flex flex-wrap justify-between items-center gap-4">
        <div className="space-y-2 min-w-0 flex-1">
          <ShimmerBlock className="w-44 max-w-full h-5" />
          <ShimmerBlock className="w-64 max-w-full h-3" />
        </div>
        <div className="flex flex-wrap gap-2">
          <ShimmerBlock className="w-36 h-10 rounded-xl" />
          <ShimmerBlock className="w-24 h-10 rounded-xl" />
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <ShimmerBlock className="flex-1 min-w-[180px] h-10 rounded-xl" />
        <ShimmerBlock className="w-full sm:w-40 h-10 rounded-xl" />
      </div>

      <div className="bg-[#181A1F] border border-white/10 rounded-2xl p-4 sm:p-5 space-y-3">
        {[1, 2, 3, 4].map((i) => (
          <ShimmerBlock key={i} className="w-full h-20 rounded-2xl" />
        ))}
      </div>
    </div>
  );
}

export function ReportsSkeleton() {
  return (
    <div className="space-y-6 w-full min-w-0" id="reports-skeleton">
      <div className="border-b border-white/10 pb-4 flex flex-wrap justify-between items-center gap-3">
        <div className="space-y-2 min-w-0 flex-1">
          <ShimmerBlock className="w-48 max-w-full h-5" />
          <ShimmerBlock className="w-64 max-w-full h-3" />
        </div>
        <ShimmerBlock className="w-32 h-9 rounded-xl flex-shrink-0" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="bg-[#181A1F] border border-white/10 rounded-2xl p-4 space-y-3">
            <ShimmerBlock className="w-20 h-2.5" />
            <ShimmerBlock className="w-28 h-6" />
          </div>
        ))}
      </div>
      <div className="bg-[#181A1F] border border-white/10 rounded-2xl p-5 space-y-4">
        <ShimmerBlock className="w-40 max-w-full h-4" />
        <div className="space-y-2">
          {[1, 2, 3, 4, 5].map((i) => (
            <ShimmerBlock key={i} className="w-full h-8" />
          ))}
        </div>
      </div>
    </div>
  );
}
