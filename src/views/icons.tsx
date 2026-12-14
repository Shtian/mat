import { raw } from "hono/html";
import { iconPaths } from "../icon-paths";

export type IconName = keyof typeof iconPaths;

export function Icon({ name, size = 20, class: cls }: { name: IconName; size?: number; class?: string }) {
  return raw(
    `<svg class="${cls ? `icon ${cls}` : "icon"}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${iconPaths[name] ?? ""}</svg>`,
  );
}
