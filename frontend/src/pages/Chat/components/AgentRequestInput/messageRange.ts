export function range(first: number, last: number) {
  return first === last ? `#${first}` : `#${first}–${last}`;
}
