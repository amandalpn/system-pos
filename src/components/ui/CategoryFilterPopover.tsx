import React, { useState, useMemo, useEffect, useRef } from 'react';
import { ChevronDown, Search, SlidersHorizontal, X } from 'lucide-react';
import { Treatment } from '../../types';

interface CategoryFilterPopoverProps {
  treatments: Treatment[];
  activeCategory: string;
  onChange: (category: string) => void;
  align?: 'left' | 'right';
}

/**
 * Reusable solid popover for filtering services by dynamic category with counts and search.
 */
export function CategoryFilterPopover({
  treatments,
  activeCategory,
  onChange,
  align = 'left',
}: CategoryFilterPopoverProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [categorySearch, setCategorySearch] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  const categoryItems = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of treatments) {
      const cat = (item.kategori || '').trim();
      if (!cat) continue;
      counts.set(cat, (counts.get(cat) || 0) + 1);
    }

    const sorted = Array.from(counts.entries())
      .sort((a, b) => a[0].localeCompare(b[0], 'id'))
      .map(([name, count]) => ({ name, count }));

    return [{ name: 'Semua', count: treatments.length }, ...sorted];
  }, [treatments]);

  useEffect(() => {
    if (
      activeCategory !== 'Semua' &&
      !categoryItems.some((c) => c.name === activeCategory)
    ) {
      onChange('Semua');
    }
  }, [activeCategory, categoryItems, onChange]);

  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
        setCategorySearch('');
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
        setCategorySearch('');
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const filteredCategories = useMemo(() => {
    const q = categorySearch.trim().toLowerCase();
    if (!q) return categoryItems;
    return categoryItems.filter((c) => c.name.toLowerCase().includes(q));
  }, [categoryItems, categorySearch]);

  const isFiltered = activeCategory !== 'Semua';

  return (
    <div ref={containerRef} className="relative flex items-center gap-1.5 flex-shrink-0">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        className={`min-h-[42px] px-3.5 py-2 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
          isFiltered
            ? 'bg-[#D4AF37]/15 text-[#D4AF37] border-[#D4AF37]/40'
            : 'bg-[#181A1F] text-zinc-200 border-white/10 hover:border-[#D4AF37]/40'
        }`}
      >
        <SlidersHorizontal className="w-3.5 h-3.5 flex-shrink-0 text-[#D4AF37]" />
        <span className="max-w-[160px] truncate">
          Kategori: {activeCategory}
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 flex-shrink-0 transition-transform duration-150 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {isFiltered && (
        <button
          type="button"
          onClick={() => {
            onChange('Semua');
            setIsOpen(false);
            setCategorySearch('');
          }}
          aria-label="Reset filter kategori"
          title="Reset filter kategori"
          className="min-w-[40px] min-h-[42px] flex items-center justify-center rounded-xl bg-[#181A1F] border border-white/10 text-zinc-300 hover:text-[#D4AF37] hover:border-[#D4AF37]/40 transition-colors cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}

      {isOpen && (
        <div
          role="listbox"
          aria-label="Daftar kategori layanan"
          className={`absolute ${align === 'right' ? 'right-0' : 'left-0'} top-full mt-2 w-[300px] sm:w-[440px] max-w-[calc(100vw-2rem)] sm:max-w-[calc(100vw-7rem)] bg-[#181A1F] border border-white/10 rounded-2xl shadow-xl p-3 z-40 space-y-2.5`}
        >
          {/* Search inside popover */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#D4AF37]" />
            <input
              type="text"
              value={categorySearch}
              onChange={(e) => setCategorySearch(e.target.value)}
              placeholder="Cari kategori..."
              autoFocus
              className="w-full min-h-[40px] bg-[#22252C] border border-white/10 rounded-xl pl-9 pr-3 py-2 text-xs font-medium text-zinc-100 placeholder-zinc-400 focus:outline-none focus:border-[#D4AF37]"
            />
          </div>

          {/* 1-col mobile / 2-col tablet+desktop category grid */}
          {filteredCategories.length === 0 ? (
            <div className="py-6 text-center text-xs text-zinc-400">
              Kategori tidak ditemukan.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-[280px] overflow-y-auto pr-0.5">
              {filteredCategories.map((cat) => {
                const isActive = activeCategory === cat.name;
                return (
                  <button
                    type="button"
                    key={cat.name}
                    role="option"
                    aria-selected={isActive}
                    onClick={() => {
                      onChange(cat.name);
                      setIsOpen(false);
                      setCategorySearch('');
                    }}
                    className={`min-h-[40px] px-3 py-2 rounded-xl border text-xs flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#D4AF37] text-[#0F1012] border-[#D4AF37] font-semibold'
                        : 'bg-[#14161A] text-zinc-200 border-white/10 hover:border-[#D4AF37]/40'
                    }`}
                  >
                    <span className="truncate">{cat.name}</span>
                    <span
                      className={`text-[11px] tabular-nums flex-shrink-0 ${
                        isActive ? 'text-[#0F1012] opacity-80 font-semibold' : 'text-zinc-400'
                      }`}
                    >
                      {cat.count}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default CategoryFilterPopover;
