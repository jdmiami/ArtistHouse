import { ViewTransition } from "react";

// Templates remount on every navigation, so each page gets an enter/exit animation (layouts persist and wouldn't).
// default="none": realtime refreshes and Suspense reveals don't animate, only navigations do.
export default function Template({ children }: { children: React.ReactNode }) {
  return (
    <ViewTransition enter="page-in" exit="page-out" default="none">
      <div>{children}</div>
    </ViewTransition>
  );
}
