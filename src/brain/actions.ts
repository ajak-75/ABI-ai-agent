import type { PhoneAction } from '../store/types';

/**
 * Phone intents: turn a recognised date/contact into a button that opens the
 * real Android app (calendar, SMS, dialer) or a web search. Everything is a
 * plain URL through Linking.openURL — no hidden actions, no auto-send.
 */

export interface DateHint {
  label: string;
  date: Date;
  hasTime: boolean;
}

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

function atMidnight(base: Date): Date {
  const date = new Date(base);
  date.setHours(0, 0, 0, 0);
  return date;
}

function addDays(base: Date, days: number): Date {
  const date = new Date(base);
  date.setDate(date.getDate() + days);
  return date;
}

export function parseDateHint(text: string, base: Date = new Date()): DateHint | null {
  const today = atMidnight(base);
  let target: Date | null = null;
  let label = '';

  if (/모레/.test(text)) {
    target = addDays(today, 2);
    label = '모레';
  } else if (/내일/.test(text)) {
    target = addDays(today, 1);
    label = '내일';
  } else if (/오늘/.test(text)) {
    target = today;
    label = '오늘';
  }

  if (!target) {
    const explicit = text.match(/(\d{1,2})\s*월\s*(\d{1,2})\s*일/);
    if (explicit) {
      const month = Number(explicit[1]);
      const day = Number(explicit[2]);
      const candidate = new Date(base.getFullYear(), month - 1, day);
      if (candidate.getFullYear() === base.getFullYear()) {
        target = candidate;
        label = `${month}월 ${day}일`;
      }
    }
  }

  if (!target) {
    const weekdayMatch = text.match(/(이번\s*주|다음\s*주)?\s*([일월화수목금토])요일/);
    if (weekdayMatch) {
      const wanted = WEEKDAYS.indexOf(weekdayMatch[2]);
      const nextWeek = Boolean(weekdayMatch[1]?.includes('다음'));
      const current = base.getDay();
      let delta = (wanted - current + 7) % 7;
      if (delta === 0) delta = 7;
      if (nextWeek) delta += 7;
      target = addDays(today, delta);
      label = `${weekdayMatch[1] ?? ''} ${weekdayMatch[2]}요일`.trim();
    }
  }

  if (!target) return null;

  const timeMatch = text.match(/(오전|오후)?\s*(\d{1,2})\s*시(?:\s*(\d{1,2})\s*분|\s*반)?/);
  let hasTime = false;
  if (timeMatch) {
    let hour = Number(timeMatch[2]);
    const minute = timeMatch[3] ? Number(timeMatch[3]) : /반/.test(text) ? 30 : 0;
    if (timeMatch[1] === '오후' && hour < 12) hour += 12;
    if (!timeMatch[1] && hour <= 7) hour += 12; // "3시" in a business context is afternoon
    if (hour >= 0 && hour <= 23) {
      target.setHours(hour, minute, 0, 0);
      hasTime = true;
      label = `${label} ${timeMatch[1] ? `${timeMatch[1]} ` : ''}${timeMatch[2]}시${minute ? ` ${minute}분` : ''}`.trim();
    }
  }

  return { label, date: target, hasTime };
}

export function findPhoneNumber(text: string): string | null {
  const match = text.match(/(01[016789])[-\s.]?(\d{3,4})[-\s.]?(\d{4})/);
  if (!match) return null;
  return `${match[1]}-${match[2]}-${match[3]}`;
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

function compact(date: Date): string {
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}`;
}

function stamp(date: Date): string {
  return `${compact(date)}T${pad(date.getHours())}${pad(date.getMinutes())}00`;
}

export function buildCalendarUrl(title: string, hint: DateHint, details: string): string {
  const cleanTitle = title.replace(/\s+/g, ' ').trim().slice(0, 70) || 'AbiCEO 일정';
  let dates: string;
  if (hint.hasTime) {
    const end = new Date(hint.date.getTime() + 60 * 60 * 1000);
    dates = `${stamp(hint.date)}/${stamp(end)}`;
  } else {
    dates = `${compact(hint.date)}/${compact(addDays(hint.date, 1))}`;
  }
  return (
    'https://calendar.google.com/calendar/render?action=TEMPLATE' +
    `&text=${encodeURIComponent(cleanTitle)}` +
    `&dates=${dates}` +
    `&details=${encodeURIComponent(details.slice(0, 400))}`
  );
}

export function buildSearchUrl(query: string): string {
  return `https://www.google.com/search?q=${encodeURIComponent(query)}`;
}

export interface ActionInput {
  /** The user's instruction — the source of dates, numbers and titles. */
  text: string;
  /** A short topic for the search button. */
  searchQuery?: string;
  /** Title used for a calendar event. */
  title?: string;
}

export function buildPhoneActions({ text, searchQuery, title }: ActionInput): PhoneAction[] {
  const actions: PhoneAction[] = [];
  const hint = parseDateHint(text);
  if (hint) {
    actions.push({
      kind: 'calendar',
      label: `📅 캘린더 (${hint.label})`,
      url: buildCalendarUrl(title ?? text, hint, text),
    });
  }

  const phone = findPhoneNumber(text);
  if (phone) {
    actions.push({
      kind: 'call',
      label: `📞 전화 ${phone}`,
      url: `tel:${phone.replace(/-/g, '')}`,
    });
    actions.push({
      kind: 'sms',
      label: '💬 문자',
      url: `sms:${phone.replace(/-/g, '')}?body=${encodeURIComponent(text.slice(0, 120))}`,
    });
  }

  const query = (searchQuery ?? '').trim();
  if (query.length >= 2) {
    actions.push({
      kind: 'search',
      label: '🔍 검색',
      url: buildSearchUrl(query),
    });
  }

  return actions;
}
