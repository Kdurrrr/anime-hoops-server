// The calendar: a 48-minute day (1 game hour = 2 real minutes - long enough that the after-school kids,
// the after-work dads and the weekend crowd each have a real stretch at the court), a day counter and a
// weekday, and school days vs summer. Pure: main gives it the sky clock; the encounter model and the
// area's schedules read it.
export const CALENDAR = {
  dayMinutes: 48,          // real minutes per in-game day (the sky used to do it in 5)
  startWeekday: 4,         // day 0 is a Friday (0 = Monday)
  summer: false,           // school's out: students all day, college players home, pros in the off-season
};
export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const hoursPerSecond = (C = CALENDAR) => 24 / (C.dayMinutes * 60);
export const weekdayOf = (day, C = CALENDAR) => (((day + C.startWeekday) % 7) + 7) % 7;
export const isWeekend = (day, C = CALENDAR) => weekdayOf(day, C) >= 5;
export const isSchoolDay = (day, C = CALENDAR) => !C.summer && !isWeekend(day, C);
// what the encounter model and the schedules need about "now"
export function when(day, hour, C = CALENDAR) {
  return { day, hour, weekday: weekdayOf(day, C), weekend: isWeekend(day, C), summer: !!C.summer, school: isSchoolDay(day, C) && hour >= 7.5 && hour < 14.5 };
}
export const whenText = (w) => `${WEEKDAYS[w.weekday]}${w.summer ? ' (summer)' : ''}`;
