import { createElement } from "react";
import {
  Battery,
  Car,
  CarFront,
  Cog,
  Disc3,
  DoorOpen,
  Fan,
  Flashlight,
  Fuel,
  Lightbulb,
  Microchip,
  PanelTop,
  ScanEye,
  Settings2,
  Wrench,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

// Listings carry no photos, so each part category gets an icon tile instead.
const ICONS: [RegExp, LucideIcon][] = [
  [/headlight|fog light/i, Lightbulb],
  [/tail light/i, Flashlight],
  [/mirror/i, ScanEye],
  [/door/i, DoorOpen],
  [/wheel|tire|rim|brake|rotor/i, Disc3],
  [/bumper|grille|fender|hood/i, CarFront],
  [/trunk|tailgate|windshield|window|panel|roof/i, PanelTop],
  [/radiator|fan|condenser/i, Fan],
  [/fuel/i, Fuel],
  [/battery/i, Battery],
  [/alternator|starter|wiring/i, Zap],
  [/control module|ecu/i, Microchip],
  [/transmission|clutch|differential|drive shaft|axle/i, Settings2],
  [/engine|head|manifold|pump|turbo|pan/i, Cog],
  [/seat|dashboard|steering|airbag|interior/i, Car],
];

export function partIconFor(category: string | null): LucideIcon {
  if (!category) return Wrench;
  return ICONS.find(([pattern]) => pattern.test(category))?.[1] ?? Wrench;
}

export function PartIcon({ category, className }: { category: string | null; className?: string }) {
  // createElement rather than <Icon />: the icon is picked per render from a fixed table.
  const icon = createElement(partIconFor(category), { className: "size-1/2", strokeWidth: 1.5 });
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center border border-foreground/10 bg-foreground/[0.03] text-foreground/75 transition-colors duration-300 group-hover:border-primary/50 group-hover:text-primary",
        className
      )}
      aria-hidden="true"
    >
      {icon}
    </span>
  );
}
