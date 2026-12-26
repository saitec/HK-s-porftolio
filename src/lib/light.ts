/** The sun is up from six to six, and the moon does the other half */
export function skyAt(hour: number) {
  hour %= 24;
  const day = hour >= 6 && hour < 18;
  const t = ((hour - (day ? 6 : 18) + 24) % 24) / 12;
  return { day, t, up: Math.sin(t * Math.PI) };
}
