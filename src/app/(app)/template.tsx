import { ViewTransition } from "react";

// Templates remount on every navigation, so each page gets an enter/exit animation (layouts persist and wouldn't).
// Tab switches slide left/right by tab order (types set on the nav links); anything else fades up.
// default="none": realtime refreshes and Suspense reveals don't animate, only navigations do.
export default function Template({ children }: { children: React.ReactNode }) {
  return (
    <ViewTransition
      enter={{ "tab-forward": "tab-forward", "tab-back": "tab-back", default: "page-in" }}
      exit={{ "tab-forward": "tab-forward", "tab-back": "tab-back", default: "page-out" }}
      default="none"
    >
      <div>{children}</div>
    </ViewTransition>
  );
}
