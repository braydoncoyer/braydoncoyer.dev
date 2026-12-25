import { ReactNode } from "react";
import { cn } from "../lib/utils";

type AnimatedTextProps = {
  children: ReactNode;
  delay?: number;
  duration?: number;
  className?: string;
  as?: "h1" | "h2" | "h3" | "h4" | "h5" | "h6" | "p" | "span" | "div";
};

export function AnimatedText({
  children,
  delay = 0,
  duration = 0.6,
  className = "",
  as: Component = "div",
}: AnimatedTextProps) {
  return (
    <Component
      className={cn("motion-safe:animate-rise-in", className)}
      style={{ animationDuration: `${duration}s`, animationDelay: `${delay}s` }}
    >
      {children}
    </Component>
  );
}
