"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

interface PaginationProps {
  page: number;
  pages: number;
  total: number;
  limit: number;
  onPageChange: (nextPage: number) => void;
}

function getPageNumbers(current: number, totalPages: number): (number | "ellipsis")[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const result: (number | "ellipsis")[] = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(totalPages - 1, current + 1);
  if (start > 2) result.push("ellipsis");
  for (let p = start; p <= end; p++) result.push(p);
  if (end < totalPages - 1) result.push("ellipsis");
  result.push(totalPages);
  return result;
}

export function Pagination({
  page,
  pages,
  total,
  limit,
  onPageChange,
}: PaginationProps) {
  if (pages <= 1) return null;

  const startItem = (page - 1) * limit + 1;
  const endItem = Math.min(total, page * limit);
  const pageNumbers = getPageNumbers(page, pages);

  return (
    <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-800/80 pt-4 sm:flex-row">
      <p className="text-xs text-slate-400">
        Showing <span className="font-medium text-slate-200">{startItem}</span>&ndash;
        <span className="font-medium text-slate-200">{endItem}</span> of{" "}
        <span className="font-medium text-slate-200">{total.toLocaleString()}</span>
      </p>

      <div className="flex flex-wrap items-center justify-center gap-1 sm:gap-1.5">
        <button
          type="button"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900 px-2 py-1.5 text-xs font-medium text-slate-300 transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40 sm:px-2.5"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          <span className="hidden xs:inline sm:inline">Prev</span>
        </button>

        {pageNumbers.map((num, idx) =>
          num === "ellipsis" ? (
            <span key={`e-${idx}`} className="px-1 text-xs text-slate-500 sm:px-1.5">
              &hellip;
            </span>
          ) : (
            <button
              key={num}
              type="button"
              onClick={() => onPageChange(num)}
              className={`min-w-[28px] rounded-lg px-2 py-1.5 text-xs font-medium transition sm:min-w-[30px] sm:px-2.5 ${
                num === page
                  ? "bg-indigo-600 text-white"
                  : "border border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800"
              }`}
            >
              {num}
            </button>
          )
        )}

        <button
          type="button"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= pages}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900 px-2 py-1.5 text-xs font-medium text-slate-300 transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40 sm:px-2.5"
        >
          <span className="hidden xs:inline sm:inline">Next</span>
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
