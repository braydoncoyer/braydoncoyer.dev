interface CountUpProps {
  /** Where the count-up is now. It starts at 0. */
  count: number;
  /** The real number. */
  value: number;
}

/**
 * The number on a card that counts up. Phones and reduced motion never count,
 * so there the server HTML already shows the real number instead of 0.
 */
export function CountUp({ count, value }: CountUpProps) {
  return (
    <>
      <span className="still:hidden">{count.toLocaleString("en-US")}</span>
      <span className="hidden still:inline">
        {value.toLocaleString("en-US")}
      </span>
    </>
  );
}

/**
 * For the element around a CountUp and its unit. The card shows before
 * JavaScript has loaded, so the whole row waits, with its space kept, and fades
 * in when the count starts.
 */
export function countRow({ count, value }: CountUpProps) {
  const waiting = count === 0 && value !== 0;

  return `transition-opacity duration-500 ease-out ${
    waiting ? "invisible opacity-0 still:visible still:opacity-100" : ""
  }`;
}
