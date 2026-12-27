import { entrance } from "./entrance";

interface StatsSectionHeaderProps {
  title: string;
  description?: string;
  delay?: number;
}

export function StatsSectionHeader({
  title,
  description,
  delay = 0,
}: StatsSectionHeaderProps) {
  return (
    <div
      className="motion-safe:md:animate-stats-in mb-4"
      style={entrance(delay, 0.4, "translateY(10px)")}
    >
      <h2 className="text-lg font-semibold text-text-primary">{title}</h2>
      {description && (
        <p className="mt-0.5 text-sm text-text-secondary">{description}</p>
      )}
    </div>
  );
}
