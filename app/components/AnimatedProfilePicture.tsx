import { ProfilePicture } from "./ProfilePicture";

interface AnimatedProfilePictureProps {
  delay?: number;
}

export function AnimatedProfilePicture({
  delay = 0,
}: AnimatedProfilePictureProps) {
  return (
    <div
      className="motion-safe:animate-rise-in"
      style={{ animationDuration: "0.4s", animationDelay: `${delay}s` }}
    >
      <ProfilePicture />
    </div>
  );
}
