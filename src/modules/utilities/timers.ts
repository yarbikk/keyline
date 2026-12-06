export interface ActiveTimer {
  id: number;
  label: string;
  endsAt: number;
  timeoutId: number;
}

let nextId = 1;
const activeTimers = new Map<number, ActiveTimer>();

function playChime(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [659.25, 880];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      const start = ctx.currentTime + idx * 0.14;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.14, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.36);
    });
  } catch {
    // Ignore audio errors
  }
}

function notifyDone(label: string): void {
  playChime();
  if (typeof Notification === "undefined") return;
  if (Notification.permission === "granted") {
    new Notification("Keyline Timer", { body: label });
  } else if (Notification.permission === "default") {
    void Notification.requestPermission().then((perm) => {
      if (perm === "granted") {
        new Notification("Keyline Timer", { body: label });
      }
    });
  }
}

export function startTimer(durationMs: number, label: string): ActiveTimer {
  const id = nextId++;
  const cleanLabel = label.trim() || "Timer finished";
  const endsAt = Date.now() + durationMs;
  const timeoutId = window.setTimeout(() => {
    activeTimers.delete(id);
    notifyDone(cleanLabel);
  }, durationMs);

  const timer: ActiveTimer = { id, label: cleanLabel, endsAt, timeoutId };
  activeTimers.set(id, timer);
  return timer;
}

export function cancelTimer(id: number): void {
  const existing = activeTimers.get(id);
  if (!existing) return;
  window.clearTimeout(existing.timeoutId);
  activeTimers.delete(id);
}

export function listActiveTimers(): ActiveTimer[] {
  const now = Date.now();
  return Array.from(activeTimers.values())
    .filter((t) => t.endsAt > now)
    .sort((a, b) => a.endsAt - b.endsAt);
}

export function formatRemaining(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) {
    return `${h}h ${m.toString().padStart(2, "0")}m ${s.toString().padStart(2, "0")}s`;
  }
  if (m > 0) {
    return `${m}m ${s.toString().padStart(2, "0")}s`;
  }
  return `${s}s`;
}

export function parseTimerCommand(raw: string): {
  durationMs: number;
  label: string;
  humanDuration: string;
} | null {
  const match = raw
    .trim()
    .match(
      /^(?:timer|таймер)\s+(\d+(?:[.,]\d+)?)\s*(s|sec|сек|с|m|min|мин|м|h|hr|ч)(?:\s+(.+))?$/i,
    );
  if (!match) return null;

  const amount = Number(match[1].replace(",", "."));
  const unit = match[2].toLowerCase();
  const label = (match[3] ?? "").trim();
  if (!Number.isFinite(amount) || amount <= 0) return null;

  let mult = 1000;
  let unitLabel = "s";
  if (["m", "min", "мин", "м"].includes(unit)) {
    mult = 60_000;
    unitLabel = "m";
  } else if (["h", "hr", "ч"].includes(unit)) {
    mult = 3_600_000;
    unitLabel = "h";
  }

  const durationMs = Math.round(amount * mult);
  if (durationMs < 1000 || durationMs > 24 * 3_600_000) return null;

  return {
    durationMs,
    label: label || `Timer (${amount}${unitLabel})`,
    humanDuration: `${amount}${unitLabel}`,
  };
}
