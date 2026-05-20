import type { Metadata, Viewport } from "next";
import { Geist, Instrument_Serif } from "next/font/google";
import { Toaster } from "react-hot-toast";
import AuthProvider from "@/components/auth/AuthProvider";
import { AuthProvider as AuthContextProvider } from "@/hooks/useAuth";
import { ThemeProvider } from "@/hooks/useTheme";
import "./globals.css";

const geist = Geist({
  variable: "--font-geist",
  subsets: ["latin"],
});

const instrumentSerif = Instrument_Serif({
  variable: "--font-instrument-serif",
  weight: "400",
  subsets: ["latin"],
});

export const viewport: Viewport = {
  themeColor: "#7C3AED",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL("https://esutsphere.vercel.app"),
  title: {
    template: "%s | ESUTSphere",
    default: "ESUTSphere - The Academic Hub for ESUT",
  },
  description: "Connect, share notes, and excel. The exclusive academic social network for ESUT students.",
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/favicon.png", type: "image/png" },
    ],
    apple: [
      { url: "/logo.png", type: "image/png" },
    ],
  },
  openGraph: {
    title: "ESUTSphere",
    description: "Connect, share notes, and excel. The exclusive academic social network for ESUT students.",
    url: "https://esutsphere.vercel.app",
    siteName: "ESUTSphere",
    type: "website",
    images: [{ url: "/logo.png", width: 512, height: 512 }],
  },
  twitter: {
    card: "summary_large_image",
    title: "ESUTSphere",
    description: "The Academic Hub for ESUT Students",
    images: ["/logo.png"],
  },
  verification: {
    google: "F3WW92_FNlQviz77sKTnTL-EnbLbWuh0P1snZC5e72o",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-theme="dark"
      suppressHydrationWarning
      className={`${geist.variable} ${instrumentSerif.variable} antialiased`}
    >
      <body className="min-h-screen bg-bg-base text-text-primary font-ui selection:bg-brand selection:text-white">
        <ThemeProvider>
          <AuthContextProvider>
            <AuthProvider>
              {children}
            </AuthProvider>
          </AuthContextProvider>
        </ThemeProvider>
        <Toaster 
          position="top-center" 
          toastOptions={{
            style: {
              background: 'var(--color-bg-surface-2)',
              color: 'var(--color-text-primary)',
              border: '1px solid rgba(124, 58, 237, 0.2)',
              borderRadius: '12px',
              fontSize: '13.5px',
              fontWeight: 500,
              backdropFilter: 'blur(16px)',
              boxShadow: '0 10px 30px rgba(0, 0, 0, 0.2)',
            },
            success: {
              iconTheme: {
                primary: '#7C3AED',
                secondary: '#fff',
              },
            },
            error: {
              iconTheme: {
                primary: '#EF4444',
                secondary: '#fff',
              },
            },
          }}
        />
      </body>
    </html>
  );
}
