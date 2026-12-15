// Pure display helpers. No DOM access, so they can be unit-tested with `node --test`.

const DAY_MS = 24 * 60 * 60 * 1000;

export function toIsoDate(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

export function itemDate(item) {
    return item.type === 'event' ? item.startDate : item.dueDate;
}

export function itemTime(item) {
    return item.type === 'event' ? item.startTime : item.dueTime;
}

function dayOffset(dateIso, now) {
    const [year, month, day] = dateIso.split('-').map(Number);
    const target = new Date(year, month - 1, day);
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return Math.round((target - today) / DAY_MS);
}

export function isOverdue(item, now) {
    if (item.completed || item.isVirtual || item.noDue) return false;
    const dateIso = itemDate(item);
    if (!dateIso) return false;

    const todayIso = toIsoDate(now);
    if (dateIso < todayIso) return true;
    if (dateIso > todayIso) return false;

    const timeValue = itemTime(item);
    if (!timeValue) return false;
    return new Date(`${dateIso}T${timeValue}`) < now;
}

export function formatTimeCell(item, now) {
    const dateIso = itemDate(item);
    if (item.noDue || !dateIso) return '—';

    const offset = dayOffset(dateIso, now);
    if (offset === 0 && itemTime(item)) {
        return itemTime(item);
    }

    const [year, month, day] = dateIso.split('-').map(Number);
    const date = new Date(year, month - 1, day);
    if (Math.abs(offset) <= 6) {
        return date.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase();
    }
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }).toUpperCase();
}

// First day on or after fromIso for which matches(iso) is true, or null if stopIso (inclusive
// limit, optional) comes first. Steps in local days; gives up after ~50 years.
export function firstMatchOnOrAfter(fromIso, matches, stopIso = '') {
    const [year, month, day] = fromIso.split('-').map(Number);
    const candidate = new Date(year, month - 1, day);
    for (let i = 0; i < 366 * 50; i += 1) {
        const iso = toIsoDate(candidate);
        if (stopIso && iso > stopIso) return null;
        if (matches(iso)) return iso;
        candidate.setDate(candidate.getDate() + 1);
    }
    return null;
}

// Whole days between two ISO dates. Counted in UTC, where every day is 24 hours, so a
// daylight-saving change in between can't drop a day.
export function daysBetween(startIso, endIso) {
    return Math.round((Date.parse(`${endIso}T00:00:00Z`) - Date.parse(`${startIso}T00:00:00Z`)) / 86400000);
}

// Calendar weeks (Sunday to Saturday) between two ISO dates: 0 when they share a week. Repeat rules
// use this rather than 7-day blocks because their anchor moves with every completion.
export function weeksBetween(startIso, endIso) {
    const weekday = (iso) => new Date(`${iso}T00:00:00Z`).getUTCDay();
    return (daysBetween(startIso, endIso) + weekday(startIso) - weekday(endIso)) / 7;
}

// False when a repeat rule needs chosen days and has none, so it would never land on a date.
export function hasRepeatDays(rule) {
    if (rule.unit === 'week') return Boolean(rule.daysOfWeek?.length);
    if (rule.unit !== 'month') return true;
    // Missing week-of-month lists fall back to the first Sunday; only an empty one can't match.
    if (rule.monthPattern === 'weekday') return rule.monthWeeks?.length !== 0 && rule.monthWeekdays?.length !== 0;
    return Boolean(rule.daysOfMonth?.length);
}

export function showsInDateTab(item, todayIso) {
    if (!item.completed) return true;
    return item.completedOn === todayIso && !item.dismissed;
}

export function resolveTheme(stored, prefersDark) {
    if (stored === 'light' || stored === 'dark') return stored;
    return prefersDark ? 'dark' : 'light';
}

export function shouldOpenSheetOnKey(event) {
    if (event.key !== 'n' && event.key !== 'N') return false;
    if (event.ctrlKey || event.metaKey || event.altKey) return false;
    const target = event.target || {};
    if (target.isContentEditable) return false;
    return !['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
}

// Parse a typed clock time into "HH:mm". Accepts 24-hour ("9:05", "18:30") and 12-hour
// ("9pm", "9:30 PM", "12 am") forms. Returns null when the text is not a real time.
export function parseClockInput(text) {
    const match = /^(\d{1,2})(?:[:.](\d{2}))?\s*([ap])?\.?\s*m?\.?$/i.exec(String(text).trim());
    if (!match) return null;
    let hour = Number(match[1]);
    const minute = match[2] === undefined ? 0 : Number(match[2]);
    const meridiem = match[3]?.toLowerCase();
    if (minute > 59) return null;
    if (meridiem) {
        if (hour < 1 || hour > 12) return null;
        hour = (hour % 12) + (meridiem === 'p' ? 12 : 0);
    } else if (match[2] === undefined || hour > 23) {
        // A bare number like "9" is ambiguous without am/pm; require minutes in 24-hour form.
        return null;
    }
    return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}
