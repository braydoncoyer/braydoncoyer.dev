import { GridWrapper } from "../GridWrapper";

export function StatsPageHeader() {
  // Below md and with reduced motion the text shows at once, with no entrance
  return (
    <section>
      <GridWrapper>
        <div
          className="text-center motion-safe:md:animate-rise-in"
          style={{ animationDuration: "0.5s" }}
        >
          <span className="text-sm font-medium text-indigo-600">Stats</span>
        </div>
      </GridWrapper>
      <GridWrapper>
        <h1
          className="mx-auto mt-4 max-w-2xl text-balance text-center text-4xl font-medium leading-tight tracking-tighter text-text-primary md:text-5xl motion-safe:md:animate-rise-in"
          style={{ animationDuration: "0.5s", animationDelay: "0.1s" }}
        >
          A peek behind the curtain
        </h1>
      </GridWrapper>
      <GridWrapper>
        <p
          className="mx-auto mt-4 max-w-xl text-center leading-8 text-text-secondary motion-safe:md:animate-rise-in"
          style={{ animationDuration: "0.5s", animationDelay: "0.2s" }}
        >
          Numbers, metrics, and fun facts about this little corner of the
          internet. Updated in real-time.
        </p>
      </GridWrapper>
    </section>
  );
}
