"use client";

import { memo, useState } from "react";

//slides its content open and closed, and only keeps it on the page while it's showing
export default function Expand({ open, children }: { open: boolean; children: React.ReactNode }) {
  const [shown, setShown] = useState(open);
  if (open && !shown) setShown(true);

  return (
    <div
      inert={!open}
      className={`-mx-1 grid transition-[grid-template-rows,opacity] duration-250 ease-smooth ${open ? "grid-rows-[1fr]" : "grid-rows-[0fr] opacity-0"}`}
      onTransitionEnd={(e) => {
        if (!open && e.target === e.currentTarget) setShown(false);
      }}
    >
      {shown && (
        <div className="min-h-0 overflow-hidden px-1">
          <Content open={open}>{children}</Content>
        </div>
      )}
    </div>
  );
}

//stays as it was while closing, so nothing jumps on the way out
const Content = memo(
  function Content({ children }: { open: boolean; children: React.ReactNode }) {
    return children;
  },
  (_, next) => !next.open
);
