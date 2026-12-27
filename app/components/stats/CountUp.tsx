interface CountUpProps {
  /** Where the count-up is now. It starts at 0. */
  count: number;
  /** The real number. */
  value: number;
}

/**
 * The number on a card that counts up. The card shows before JavaScript has
 * loaded, so the number stays hidden until its count starts instead of showing
 * 0. Phones and reduced motion never count, so there the server HTML already
 * shows the real number.
 */
export function CountUp({ count, value }: CountUpProps) {
  const waiting = count === 0 && value !== 0;

  return (
    <>
      <span
        className={`transition-opacity duration-500 ease-out still:hidden ${waiting ? "invisible opacity-0" : ""}`}
      >
        {count.toLocaleString("en-US")}
      </span>
      <span className="hidden still:inline">
        {value.toLocaleString("en-US")}
      </span>
    </>
  );
}
