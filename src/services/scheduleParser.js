/**
 * Natural Language Schedule Parser
 * Supports English & Indonesian expressions:
 * - "now", "sekarang", "immediately"
 * - "tomorrow 6pm", "tomorrow 18:00", "besok 18:00", "besok jam 18:00", "besok 6pm"
 * - "today 20:00", "hari ini 20:00", "hari ini jam 8pm"
 * - "in 30 minutes", "in 2 hours", "in 1 day", "dalam 30 menit", "dalam 2 jam"
 * - ISO strings or "YYYY-MM-DD HH:mm"
 */

function parseTimePart(str) {
  // Match 12h format: 6pm, 6:30pm, 6:30 pm
  const ampm = str.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)/i);
  if (ampm) {
    let hour = parseInt(ampm[1], 10);
    const minute = ampm[2] ? parseInt(ampm[2], 10) : 0;
    const meridiem = ampm[3].toLowerCase();
    if (meridiem === 'pm' && hour < 12) hour += 12;
    if (meridiem === 'am' && hour === 12) hour = 0;
    return { hour, minute };
  }

  // Match 24h format: 18:00, 18.00, jam 18
  const h24 = str.match(/(?:jam\s*)?(\d{1,2})(?:[:.](\d{2}))/);
  if (h24) {
    const hour = Math.min(23, Math.max(0, parseInt(h24[1], 10)));
    const minute = Math.min(59, Math.max(0, parseInt(h24[2], 10)));
    return { hour, minute };
  }

  const jamOnly = str.match(/jam\s*(\d{1,2})/i);
  if (jamOnly) {
    return { hour: Math.min(23, Math.max(0, parseInt(jamOnly[1], 10))), minute: 0 };
  }

  return null;
}

export function parseScheduleExpression(rawInput = 'now', referenceDate = new Date()) {
  const raw = String(rawInput || 'now').trim();
  const lower = raw.toLowerCase();

  // 1. Immediate
  if (!lower || ['now', 'sekarang', 'immediately', 'langsung', 'asap'].includes(lower)) {
    return {
      raw: raw || 'now',
      isImmediate: true,
      date: new Date(referenceDate.getTime()),
      iso: new Date(referenceDate.getTime()).toISOString(),
    };
  }

  // 2. Relative: "in X minutes/hours/days" or "dalam X menit/jam/hari"
  const relMatch = lower.match(/(?:in|dalam)\s+(\d+)\s*(minute|minutes|min|menit|hour|hours|hr|jam|day|days|hari)/i);
  if (relMatch) {
    const amount = parseInt(relMatch[1], 10);
    const unit = relMatch[2].toLowerCase();
    let ms = 0;
    if (['minute', 'minutes', 'min', 'menit'].includes(unit)) ms = amount * 60 * 1000;
    else if (['hour', 'hours', 'hr', 'jam'].includes(unit)) ms = amount * 3600 * 1000;
    else if (['day', 'days', 'hari'].includes(unit)) ms = amount * 86400 * 1000;
    const target = new Date(referenceDate.getTime() + ms);
    return {
      raw,
      isImmediate: ms <= 5000,
      date: target,
      iso: target.toISOString(),
    };
  }

  // 3. Tomorrow / Besok
  if (lower.includes('tomorrow') || lower.includes('besok')) {
    const target = new Date(referenceDate.getTime());
    target.setDate(target.getDate() + 1);
    const time = parseTimePart(lower) || { hour: 9, minute: 0 };
    target.setHours(time.hour, time.minute, 0, 0);
    return {
      raw,
      isImmediate: false,
      date: target,
      iso: target.toISOString(),
    };
  }

  // 4. Today / Hari ini
  if (lower.includes('today') || lower.includes('hari ini')) {
    const target = new Date(referenceDate.getTime());
    const time = parseTimePart(lower);
    if (time) {
      target.setHours(time.hour, time.minute, 0, 0);
      if (target.getTime() <= referenceDate.getTime()) {
        return {
          raw,
          isImmediate: true,
          date: new Date(referenceDate.getTime()),
          iso: new Date(referenceDate.getTime()).toISOString(),
        };
      }
    }
    return {
      raw,
      isImmediate: false,
      date: target,
      iso: target.toISOString(),
    };
  }

  // 5. Standard ISO or YYYY-MM-DD HH:mm
  const parsedDate = new Date(raw.replace(' ', 'T'));
  if (!Number.isNaN(parsedDate.getTime())) {
    const isImmediate = parsedDate.getTime() <= referenceDate.getTime() + 5000;
    return {
      raw,
      isImmediate,
      date: isImmediate ? new Date(referenceDate.getTime()) : parsedDate,
      iso: (isImmediate ? new Date(referenceDate.getTime()) : parsedDate).toISOString(),
    };
  }

  // Fallback to immediate if unparseable
  return {
    raw,
    isImmediate: true,
    date: new Date(referenceDate.getTime()),
    iso: new Date(referenceDate.getTime()).toISOString(),
  };
}

/**
 * Parse CLI platform schedule string:
 * "x:now,linkedin:tomorrow 6pm,facebook:tomorrow 6pm,website:tomorrow 6pm"
 */
export function parseCliPlatformsArg(argStr = '') {
  const entries = String(argStr)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  return entries.map((entry) => {
    const colonIdx = entry.indexOf(':');
    if (colonIdx === -1) {
      return { platform: entry.toLowerCase(), scheduleRaw: 'now' };
    }
    const platform = entry.slice(0, colonIdx).trim().toLowerCase();
    const scheduleRaw = entry.slice(colonIdx + 1).trim() || 'now';
    return { platform, scheduleRaw };
  });
}

