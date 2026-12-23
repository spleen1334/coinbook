import { generateRecurringDates, isValidRecurrenceFrequency } from '../utils/recurrence.js';
import { isValidDateString, MAX_NOTE_LENGTH, normalizeAmount, normalizeNote } from '../utils/validate.js';

export function validateExpenseSubmission(state) {
  const { addDate: date, addNote, addRecurring, addRecurrenceEnd, addRecurrenceFrequency } = state;
  const amt = normalizeAmount(state.addAmount, null);
  if (amt === null || amt <= 0) {
    return { error: 'invalidAmountToast' };
  }
  if (!isValidDateString(date)) {
    return { error: 'invalidDateToast' };
  }
  if (typeof addNote === 'string' && addNote.trim().length > MAX_NOTE_LENGTH) {
    return { error: 'noteTooLongToast' };
  }
  const note = normalizeNote(addNote);
  let dates = [date];
  if (addRecurring) {
    if (
      !isValidRecurrenceFrequency(addRecurrenceFrequency) ||
      !isValidDateString(addRecurrenceEnd) ||
      addRecurrenceEnd < date
    ) {
      return { error: 'invalidRecurrenceToast' };
    }
    dates = generateRecurringDates(date, addRecurrenceEnd, addRecurrenceFrequency);
    if (dates === null) {
      return { error: 'recurrenceTooLargeToast' };
    }
    if (!dates.length) {
      return { error: 'invalidRecurrenceToast' };
    }
  }
  return { date, amt, note, dates };
}

export function buildExpenseEntries(state, { date, amt, note, dates }) {
  const tick = Date.now();
  const recurrence = state.addRecurring
    ? {
        seriesId: 'r' + tick,
        frequency: state.addRecurrenceFrequency,
        startDate: date,
        endDate: state.addRecurrenceEnd
      }
    : null;
  return dates.map((expenseDate, index) => ({
    id: 'e' + tick + (recurrence ? '_' + index : ''),
    amount: amt,
    date: expenseDate,
    categoryId: state.addCategoryId,
    note,
    ...(recurrence ? { recurrence } : {})
  }));
}
