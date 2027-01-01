import type { Metadata } from "next";

// These addresses carry a token, so the pages opened from here are not told the address.
export const metadata: Metadata = { referrer: "strict-origin" };

export default function EmailLinkLayout({ children }: { children: React.ReactNode }) {
  return children;
}
