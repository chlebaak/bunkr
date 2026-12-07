import { getInitial } from "@/lib/dates";

interface AvatarProps {
  /** Jméno uživatele použité pro výpočet iniciály. */
  name: string;
  /** Velikost avataru. */
  size?: "sm" | "md" | "lg";
}

const SIZE_CLASSES: Record<NonNullable<AvatarProps["size"]>, string> = {
  sm: "h-8 w-8 text-xs",
  md: "h-9 w-9 text-sm",
  lg: "h-12 w-12 text-base",
};

/**
 * Kruhový avatar s počátečním písmenem jména uživatele.
 */
export function Avatar({ name, size = "md" }: AvatarProps) {
  return (
    <div
      className={`flex shrink-0 items-center justify-center rounded-full bg-bunkr-sand font-semibold text-bunkr-olive ${SIZE_CLASSES[size]}`}
      aria-hidden="true"
    >
      {getInitial(name)}
    </div>
  );
}
