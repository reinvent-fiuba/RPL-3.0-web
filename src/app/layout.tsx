import type { Metadata } from "next";
import localFont from "next/font/local";
import AppThemeProvider from "@/theme/ThemeProvider";
import { StateProvider } from "@/lib/state";
import GoogleAnalytics from "@/components/GoogleAnalytics";

// In the repo, not from next/font/google: Google sometimes answers with an address that Next.js can't
// read, and then the build fails.
const plusJakarta = localFont({
  src: "../fonts/PlusJakartaSans-latin.woff2",
  weight: "400 800",
  variable: "--font-plus-jakarta",
  display: "swap",
});

const jetbrainsMono = localFont({
  src: "../fonts/JetBrainsMono-latin.woff2",
  weight: "400 500",
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "RPL 3.0",
  description: "Resolución de Problemas en Línea",
  icons: { icon: "/favicon.ico" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={`${plusJakarta.variable} ${jetbrainsMono.variable}`}>
      <body>
        <StateProvider>
          <AppThemeProvider>
            {children}
          </AppThemeProvider>
        </StateProvider>
        <GoogleAnalytics measurementId={process.env.NEXT_PUBLIC_GA_ID} />
      </body>
    </html>
  );
}
