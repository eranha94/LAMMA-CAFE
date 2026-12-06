"use client";

import { useEffect, useMemo, useState } from "react";

type Shift = { open: number; close: number }; // minutes from midnight
const t = (hh: number, mm = 0) => hh * 60 + mm;
const SHIFTS: Shift[] = [{ open: t(7), close: t(13) }, { open: t(17), close: t(22) }];

// 0 = Sunday … 6 = Saturday. Wednesday closed.
const weeklyHours: Record<number, Shift[]> = { 0: SHIFTS, 1: SHIFTS, 2: SHIFTS, 3: [], 4: SHIFTS, 5: SHIFTS, 6: SHIFTS };

const DAY_NAMES = ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שבת"];
const clock = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

/** "נפגשים מחר ב־07:00" / "נפגשים בחמישי ב־07:00" for the next open day after `day`. */
function nextOpening(day: number) {
  for (let ahead = 1; ahead <= 7; ahead++) {
    const shifts = weeklyHours[(day + ahead) % 7];
    if (shifts.length) return `נפגשים ${ahead === 1 ? "מחר" : `ב${DAY_NAMES[(day + ahead) % 7]}`} ב־${clock(shifts[0].open)}`;
  }
  return "";
}

function getJerusalemNow() {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Jerusalem",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());

  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  const dayMap: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  return { day: dayMap[values.weekday], minutes: Number(values.hour) * 60 + Number(values.minute) };
}

export function OpenStatus({ compact = false }: { compact?: boolean }) {
  const [now, setNow] = useState<{ day: number; minutes: number } | null>(null);

  useEffect(() => {
    const refresh = () => setNow(getJerusalemNow());
    refresh();
    const timer = window.setInterval(refresh, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const status = useMemo(() => {
    if (!now) return { open: true, label: "בודקים שעות…", detail: "" };
    const shifts = weeklyHours[now.day];
    if (!shifts.length) return { open: false, label: "סגור היום", detail: nextOpening(now.day) };

    const current = shifts.find((s) => now.minutes >= s.open && now.minutes < s.close);
    if (current) return { open: true, label: "פתוח עכשיו", detail: `עד ${clock(current.close)}` };
    const later = shifts.find((s) => now.minutes < s.open);
    if (later && later === shifts[0]) return { open: false, label: "נפתח היום", detail: `ב־${clock(later.open)}` };
    if (later) return { open: false, label: "הפסקת צהריים", detail: `נפתח שוב ב־${clock(later.open)}` };
    return { open: false, label: "סגור כרגע", detail: nextOpening(now.day) };
  }, [now]);

  return (
    <span className={`open-status ${status.open ? "is-open" : "is-closed"} ${compact ? "is-compact" : ""}`}>
      <i aria-hidden="true" />
      <span><b>{status.label}</b>{status.detail && <small>{status.detail}</small>}</span>
    </span>
  );
}
export function StoryVideo() {
  const [isPlaying, setIsPlaying] = useState(false);

  return (
    <div className={`film-frame ${isPlaying ? "is-playing" : ""}`}>
      <video
        controls
        playsInline
        preload="metadata"
        poster="/media/video-poster.jpg"
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onEnded={() => setIsPlaying(false)}
      >
        <source src="/media/about-lamma.mp4" type="video/mp4" />
      </video>

      <span className="film-play" aria-hidden="true">
        PLAY
      </span>
    </div>
  );
}

export function MotionController() {
  useEffect(() => {
    const root = document.documentElement;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    root.classList.add("js-ready");

    const revealItems = Array.from(document.querySelectorAll<HTMLElement>("[data-reveal]"));
    if (reduceMotion || !("IntersectionObserver" in window)) {
      revealItems.forEach((item) => item.classList.add("is-visible"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => entries.forEach((entry) => entry.isIntersecting && entry.target.classList.add("is-visible")),
      { threshold: 0.14, rootMargin: "0px 0px -4%" },
    );
    revealItems.forEach((item) => observer.observe(item));

    const pointer = (event: PointerEvent) => {
      root.style.setProperty("--pointer-x", `${event.clientX}px`);
      root.style.setProperty("--pointer-y", `${event.clientY}px`);
    };
    window.addEventListener("pointermove", pointer, { passive: true });

    return () => {
      observer.disconnect();
      window.removeEventListener("pointermove", pointer);
    };
  }, []);

  return null;
}
