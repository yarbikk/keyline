import { forwardRef } from "react";
import { ArrowLeft, LayoutGrid, Search, X } from "lucide-react";

export type LauncherView = "search" | "modules";

interface SearchInputProps {
  value: string;
  onChange: (value: string) => void;
  view: LauncherView;
  onToggleView: () => void;
  moduleCount: number;
  placeholder?: string;
}

export const SearchInput = forwardRef<HTMLInputElement, SearchInputProps>(
  function SearchInput(
    {
      value,
      onChange,
      view,
      onToggleView,
      moduleCount,
      placeholder = "Search...",
    },
    ref,
  ) {
    const isModules = view === "modules";

    return (
      <div className="flex items-center gap-3 px-4 h-[54px] border-b border-white/[0.08] shrink-0">
        {isModules ? (
          <button
            type="button"
            onClick={onToggleView}
            aria-label="Back to search"
            className="p-1 -ml-1 rounded-md text-white/60 hover:text-white hover:bg-white/[0.08] transition-colors shrink-0"
          >
            <ArrowLeft className="w-4 h-4" strokeWidth={2} />
          </button>
        ) : (
          <Search className="w-4 h-4 text-white/45 shrink-0" strokeWidth={2} />
        )}

        <input
          ref={ref}
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          autoFocus
          spellCheck={false}
          autoComplete="off"
          className="flex-1 min-w-0 bg-transparent text-[15px] text-white/95 placeholder:text-white/35 outline-none selection:bg-white/20"
        />

        {value.length > 0 && (
          <button
            type="button"
            onClick={() => onChange("")}
            aria-label="Clear search"
            className="p-1 rounded-md text-white/40 hover:text-white/80 hover:bg-white/[0.08] transition-colors shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}

        <button
          type="button"
          onClick={onToggleView}
          aria-pressed={isModules}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[12px] font-medium transition-colors shrink-0 ${
            isModules
              ? "bg-white/[0.12] text-white border-white/[0.18]"
              : "bg-white/[0.05] text-white/65 border-white/[0.08] hover:bg-white/[0.09] hover:text-white/90"
          }`}
        >
          <LayoutGrid className="w-3.5 h-3.5" strokeWidth={1.75} />
          <span>Modules</span>
          <span className="px-1.5 py-0.2 rounded bg-white/[0.08] text-[10.5px] font-mono text-white/75">
            {moduleCount}
          </span>
        </button>
      </div>
    );
  },
);
