import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Toaster } from "react-hot-toast";
import AuthProvider from "@/components/auth/AuthProvider";
import { AuthProvider as AuthContextProvider } from "@/hooks/useAuth";
import { ThemeProvider } from "@/hooks/useTheme";
import { baseUrl, description } from "@/lib/site";
import "./globals.css";
import "./sphere.css";
import "./workspace.css";

const ui = localFont({ src: "./fonts/dm-sans.woff2", weight: "100 1000", variable: "--font-geist" });
const title = localFont({
  src: "./fonts/plus-jakarta-sans.woff2",
  weight: "200 800",
  variable: "--font-jakarta",
});
const serif = localFont({
  src: "./fonts/instrument-serif.woff2",
  weight: "400",
  style: "italic",
  variable: "--font-instrument-serif",
});
const name = "AcadeSphere";
const pageTitle = "AcadeSphere | Your campus, connected";
const share = "/brand/share.jpg";

export const viewport: Viewport = { themeColor: "#fcfcff", width: "device-width", initialScale: 1 };
export const metadata: Metadata = {
  metadataBase: new URL(baseUrl),
  title: { template: "%s | AcadeSphere", default: pageTitle },
  description,
  applicationName: name,
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/brand/favicon-16.png", sizes: "16x16", type: "image/png" },
      { url: "/favicon.png", sizes: "32x32", type: "image/png" },
      { url: "/brand/compact.svg", type: "image/svg+xml" },
    ],
    apple: "/brand/app-180.png",
  },
  openGraph: {
    title: pageTitle,
    description,
    siteName: name,
    type: "website",
    images: [{ url: share, width: 1200, height: 630, alt: pageTitle }],
  },
  twitter: { card: "summary_large_image", title: pageTitle, description, images: [share] },
  verification: { google: "F3WW92_FNlQviz77sKTnTL-EnbLbWuh0P1snZC5e72o" },
};

// Apply the stored choice before first paint, including the old installation's preference.
const earlyTheme = `try{var t=localStorage.getItem("sphere-theme")||localStorage.getItem("esut-theme");document.documentElement.dataset.theme=(t==="dark"||((!t||t==="system")&&matchMedia("(prefers-color-scheme: dark)").matches))?"dark":"light"}catch{}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      data-theme="light"
      suppressHydrationWarning
      className={`${ui.variable} ${title.variable} ${serif.variable} antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: earlyTheme }} />
      </head>
      <body className="min-h-screen bg-bg-base text-text-primary font-ui selection:bg-brand selection:text-white">
        <ThemeProvider>
          <AuthContextProvider>
            <AuthProvider>{children}</AuthProvider>
          </AuthContextProvider>
        </ThemeProvider>
        <Toaster
          position="top-center"
          toastOptions={{
            style: {
              background: "var(--color-bg-surface-1)",
              color: "var(--color-text-primary)",
              border: "1px solid var(--line)",
              borderRadius: 16,
              fontSize: 14,
              fontWeight: 550,
              boxShadow: "0 10px 36px #1913391c",
            },
            success: { iconTheme: { primary: "#5B52F2", secondary: "#fff" } },
          }}
        />
      </body>
    </html>
  );
}
