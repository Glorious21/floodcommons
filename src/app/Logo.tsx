/** A roof above the water, and its reflection broken into waves. */
export function Logo() {
  return (
    <svg className="logo" viewBox="0 0 40 40" aria-hidden="true">
      <path d="M20 3 37 17v4H3v-4z" fill="currentColor" />
      <path d="M5 25c5-3 10-3 15 0s10 3 15 0v4c-5 3-10 3-15 0s-10-3-15 0z" className="logo-water" />
      <path d="M12 33c3-2 5-2 8 0s5 2 8 0l-8 6z" className="logo-water" />
    </svg>
  );
}
