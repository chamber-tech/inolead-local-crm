import type { ComponentProps } from "react";
import { CommandBar } from "./CommandBar";

export function TopCommandBar(props: ComponentProps<typeof CommandBar>) {
  return <CommandBar {...props} />;
}
