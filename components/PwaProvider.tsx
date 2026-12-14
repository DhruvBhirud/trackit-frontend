"use client";

import { useEffect, useState } from "react";
import { Download, X } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function PwaProvider() {
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      if (process.env.NODE_ENV === "production") {
        navigator.serviceWorker.register("/sw.js").catch(() => {});
      } else {
        navigator.serviceWorker
          .getRegistrations()
          .then((regs) => Promise.all(regs.map((r) => r.unregister())))
          .catch(() => {});
        if ("caches" in window) {
          caches
            .keys()
            .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
            .catch(() => {});
        }
      }
    }

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      if (sessionStorage.getItem("trackit_pwa_dismissed") === "1") return;
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };

    const handleInstalled = () => {
      setInstallPrompt(null);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleInstalled);
    };
  }, []);

  async function onInstallClick() {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === "accepted") {
      setInstallPrompt(null);
    }
  }

  function onDismiss() {
    sessionStorage.setItem("trackit_pwa_dismissed", "1");
    setDismissed(true);
    setInstallPrompt(null);
  }

  if (!installPrompt || dismissed) return null;

  return (
    <div className="fixed bottom-20 right-4 z-40 flex items-center gap-3 rounded-2xl border border-indigo-500/40 bg-slate-900/95 px-4 py-3 shadow-2xl backdrop-blur-md lg:bottom-5">
      <div className="text-xs">
        <p className="font-semibold text-slate-100">Install TrackIT</p>
        <p className="text-slate-400">Add to home screen for app mode</p>
      </div>
      <button
        type="button"
        onClick={onInstallClick}
        className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
      >
        <Download className="h-3.5 w-3.5" />
        Install
      </button>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss install prompt"
        className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
