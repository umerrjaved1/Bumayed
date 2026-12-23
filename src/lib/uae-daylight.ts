/** Whether it is daytime (6 am to 6 pm) in the UAE, which is always UTC+4. */
export function isUaeDaytime(now: Date = new Date()): boolean {
  const hour = (now.getUTCHours() + 4) % 24;
  return hour >= 6 && hour < 18;
}
