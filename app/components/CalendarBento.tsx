import { CalendarBentoClient } from "./CalendarBentoClient";

// Server wrapper: passes the server's date down so the first client render
// matches the prerendered HTML. The client then switches to the visitor's
// current month on mount, so the calendar never goes stale between deploys.
export function CalendarBento() {
  const now = new Date();
  return (
    <CalendarBentoClient
      initialYear={now.getFullYear()}
      initialMonth={now.getMonth()}
    />
  );
}
