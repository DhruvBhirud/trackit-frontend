"use client";

import Link from "next/link";
import { ArrowLeft, Check, Monitor, Moon, Palette, Sun } from "lucide-react";
import { ThemeMode, useTheme } from "@/components/ThemeProvider";

const options: {
  mode: ThemeMode;
  label: string;
  subtitle: string;
  icon: typeof Moon;
  previewBg: string;
  previewCard: string;
  previewBorder: string;
  previewText: string;
}[] = [
  {
    mode: "dark",
    label: "Dark",
    subtitle: "Sober black background with neutral charcoal cards.",
    icon: Moon,
    previewBg: "bg-black",
    previewCard: "bg-[#0f1115]",
    previewBorder: "border-[#222631]",
    previewText: "text-zinc-100",
  },
  {
    mode: "light",
    label: "Light",
    subtitle: "Crisp neutral light canvas with high-contrast white cards.",
    icon: Sun,
    previewBg: "bg-[#f3f4f6]",
    previewCard: "bg-white",
    previewBorder: "border-slate-200",
    previewText: "text-slate-900",
  },
  {
    mode: "system",
    label: "Device Settings",
    subtitle: "Automatically match your browser or operating system theme.",
    icon: Monitor,
    previewBg: "bg-gradient-to-r from-black via-black to-[#f3f4f6]",
    previewCard: "bg-zinc-900/90",
    previewBorder: "border-zinc-700",
    previewText: "text-zinc-100",
  },
];

export default function AppearanceSettingsPage() {
  const { themeMode, resolvedTheme, setThemeMode } = useTheme();

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <Palette className="h-6 w-6 text-indigo-400" />
            <h1 className="text-2xl font-bold text-slate-100">Theme &amp; Appearance</h1>
          </div>
          <p className="mt-1 text-sm text-slate-400">
            Choose Light, Dark, or follow your device settings. Saved automatically on this browser.
          </p>
        </div>

        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:bg-slate-800"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back
        </Link>
      </div>

      <section className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-5">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Color Theme
          </span>
          <span className="text-xs text-slate-400">
            Active: <strong className="font-semibold text-slate-200 capitalize">{resolvedTheme}</strong>
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          {options.map((opt) => {
            const Icon = opt.icon;
            const selected = themeMode === opt.mode;
            return (
              <button
                key={opt.mode}
                type="button"
                onClick={() => setThemeMode(opt.mode)}
                className={`flex flex-col rounded-xl border p-3.5 text-left transition ${
                  selected
                    ? "border-indigo-500 bg-indigo-500/10 ring-1 ring-indigo-500/40"
                    : "border-slate-800 bg-slate-950/60 hover:border-slate-700 hover:bg-slate-800/50"
                }`}
              >
                <div
                  className={`mb-3 flex h-16 w-full items-center justify-center rounded-lg border ${opt.previewBorder} ${opt.previewBg} p-2`}
                >
                  <div
                    className={`flex w-full items-center justify-between rounded-md border ${opt.previewBorder} ${opt.previewCard} px-2.5 py-1.5`}
                  >
                    <span className={`text-[11px] font-semibold ${opt.previewText}`}>
                      TrackIT
                    </span>
                    <span className="h-2 w-2 rounded-full bg-indigo-500" />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-sm font-semibold text-slate-100">
                    <Icon className="h-4 w-4 text-indigo-400" />
                    {opt.label}
                  </span>
                  {selected && (
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-indigo-600 text-white">
                      <Check className="h-3 w-3" />
                    </span>
                  )}
                </div>

                <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{opt.subtitle}</p>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
