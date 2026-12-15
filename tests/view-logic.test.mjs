import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    toIsoDate,
    isOverdue,
    formatTimeCell,
    showsInDateTab,
    resolveTheme,
    shouldOpenSheetOnKey,
    parseClockInput,
    firstMatchOnOrAfter,
    daysBetween,
    weeksBetween,
    hasRepeatDays,
} from '../view-logic.mjs';

test('firstMatchOnOrAfter finds the first matching day, respecting the stop date', () => {
    const mondays = (iso) => new Date(`${iso}T00:00:00`).getDay() === 1;
    assert.equal(firstMatchOnOrAfter('2026-12-09', mondays), '2026-12-14');
    assert.equal(firstMatchOnOrAfter('2026-12-14', mondays), '2026-12-14');
    // Crosses a month and year boundary.
    assert.equal(firstMatchOnOrAfter('2026-12-29', mondays), '2027-01-04');
    assert.equal(firstMatchOnOrAfter('2026-12-09', mondays, '2026-12-13'), null);
    assert.equal(firstMatchOnOrAfter('2026-12-09', mondays, '2026-12-14'), '2026-12-14');
    assert.equal(firstMatchOnOrAfter('2026-12-09', () => false), null);
});

test('daysBetween is not thrown off by daylight saving', () => {
    assert.equal(daysBetween('2027-03-02', '2027-03-16'), 14); // clocks go forward 03-14
    assert.equal(daysBetween('2026-10-27', '2026-11-10'), 14); // clocks go back 11-01
    assert.equal(daysBetween('2026-12-14', '2026-12-13'), -1);
});

test('weeksBetween counts Sunday-to-Saturday calendar weeks', () => {
    assert.equal(weeksBetween('2026-12-14', '2026-12-16'), 0); // Mon, Wed
    assert.equal(weeksBetween('2026-12-16', '2026-12-21'), 1); // Wed, next Mon
    assert.equal(weeksBetween('2026-12-16', '2026-12-28'), 2);
    assert.equal(weeksBetween('2026-12-13', '2026-12-19'), 0); // Sun, Sat
    assert.equal(weeksBetween('2026-12-19', '2026-12-20'), 1); // Sat, Sun
    assert.equal(weeksBetween('2027-03-02', '2027-03-16'), 2); // across daylight saving
});

test('hasRepeatDays', () => {
    assert.equal(hasRepeatDays({ unit: 'day' }), true);
    assert.equal(hasRepeatDays({ unit: 'week', daysOfWeek: [2] }), true);
    assert.equal(hasRepeatDays({ unit: 'week', daysOfWeek: [] }), false);
    assert.equal(hasRepeatDays({ unit: 'week' }), false); // Firebase drops empty lists
    assert.equal(hasRepeatDays({ unit: 'month', monthPattern: 'days', daysOfMonth: [] }), false);
    assert.equal(hasRepeatDays({ unit: 'month', monthPattern: 'weekday', monthWeeks: [1], monthWeekdays: [] }), false);
    assert.equal(hasRepeatDays({ unit: 'month', monthPattern: 'weekday' }), true);
});

// Tue Oct 20 2026, 14:00 local
const now = new Date(2026, 9, 20, 14, 0);

test('toIsoDate formats a local date', () => {
    assert.equal(toIsoDate(now), '2026-10-20');
});

test('isOverdue', () => {
    assert.equal(isOverdue({ dueDate: '2026-10-19' }, now), true);
    assert.equal(isOverdue({ dueDate: '2026-10-20', dueTime: '13:59' }, now), true);
    assert.equal(isOverdue({ dueDate: '2026-10-20', dueTime: '14:30' }, now), false);
    assert.equal(isOverdue({ dueDate: '2026-10-20' }, now), false);
    assert.equal(isOverdue({ noDue: true }, now), false);
    assert.equal(isOverdue({ dueDate: '2026-10-19', completed: true }, now), false);
    assert.equal(isOverdue({ type: 'event', startDate: '2026-10-20', startTime: '09:00' }, now), true);
});

test('formatTimeCell', () => {
    assert.equal(formatTimeCell({ dueDate: '2026-10-20', dueTime: '18:30' }, now), '18:30');
    assert.equal(formatTimeCell({ dueDate: '2026-10-19' }, now), 'MON');
    assert.equal(formatTimeCell({ dueDate: '2026-10-26' }, now), 'MON');
    assert.equal(formatTimeCell({ dueDate: '2026-10-27' }, now), 'OCT 27');
    assert.equal(formatTimeCell({ dueDate: '2026-10-13' }, now), 'OCT 13');
    assert.equal(formatTimeCell({ dueDate: '2026-10-20' }, now), 'TUE');
    assert.equal(formatTimeCell({ noDue: true }, now), '—');
});

test('showsInDateTab', () => {
    assert.equal(showsInDateTab({}, '2026-10-20'), true);
    assert.equal(showsInDateTab({ completed: true }, '2026-10-20'), false);
    assert.equal(showsInDateTab({ completed: true, completedOn: '2026-10-20' }, '2026-10-20'), true);
    assert.equal(showsInDateTab({ completed: true, completedOn: '2026-10-20', dismissed: true }, '2026-10-20'), false);
    assert.equal(showsInDateTab({ completed: true, completedOn: '2026-10-19' }, '2026-10-20'), false);
});

test('resolveTheme', () => {
    assert.equal(resolveTheme('dark', false), 'dark');
    assert.equal(resolveTheme(null, true), 'dark');
    assert.equal(resolveTheme('purple', false), 'light');
    assert.equal(resolveTheme(undefined, false), 'light');
});

test('shouldOpenSheetOnKey', () => {
    assert.equal(shouldOpenSheetOnKey({ key: 'n', target: { tagName: 'BODY' } }), true);
    assert.equal(shouldOpenSheetOnKey({ key: 'N', target: { tagName: 'DIV' } }), true);
    assert.equal(shouldOpenSheetOnKey({ key: 'n', target: { tagName: 'INPUT' } }), false);
    assert.equal(shouldOpenSheetOnKey({ key: 'n', ctrlKey: true, target: { tagName: 'BODY' } }), false);
    assert.equal(shouldOpenSheetOnKey({ key: 'n', target: { tagName: 'DIV', isContentEditable: true } }), false);
    assert.equal(shouldOpenSheetOnKey({ key: 'm', target: { tagName: 'BODY' } }), false);
});

test('parseClockInput accepts 24-hour and 12-hour times', () => {
    assert.equal(parseClockInput('09:00'), '09:00');
    assert.equal(parseClockInput('9:05'), '09:05');
    assert.equal(parseClockInput('18:30'), '18:30');
    assert.equal(parseClockInput(' 23:59 '), '23:59');
    assert.equal(parseClockInput('9pm'), '21:00');
    assert.equal(parseClockInput('9:30 PM'), '21:30');
    assert.equal(parseClockInput('9:30 p.m.'), '21:30');
    assert.equal(parseClockInput('12 am'), '00:00');
    assert.equal(parseClockInput('12:15pm'), '12:15');
});

test('parseClockInput rejects non-times', () => {
    for (const bad of ['', '9', '24:00', '9:60', '13pm', '0am', 'noon', '9:5']) {
        assert.equal(parseClockInput(bad), null, bad);
    }
});
