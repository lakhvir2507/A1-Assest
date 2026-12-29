"use client";

import { useEffect, useState } from "react";
import Marketing from "./Marketing";
import type {Metric} from "./Analytics";
import Results from "./Results";

type MarketingProps = React.ComponentProps<typeof Marketing>;

export default function Toolkit({rows, ...props}: MarketingProps & {rows: Metric[]}) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Client-only: avoids server/client markup mismatch from inline styles,
  // dynamic dates, and browser-only rendering inside Marketing/Results.
  if (!mounted) return null;

  return (
    <>
      <Marketing {...props} />
      <Results rows={rows} name={props.name} owner={props.owner} />
    </>
  );
}
