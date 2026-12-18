import { Schibsted_Grotesk, Public_Sans } from "next/font/google";
import InstallListener from "@/components/InstallListener";
import PrivateAnalytics from "@/components/PrivateAnalytics";
import ServiceWorker from "@/components/ServiceWorker";
import { LanguageProvider } from "@/i18n/LanguageProvider";
import { getLang, getT } from "@/i18n/server";
import "./globals.css";

const displayFont = Schibsted_Grotesk({
  subsets: ["latin"],
  weight: ["700", "800"],
  variable: "--font-display",
});

const bodyFont = Public_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-body",
});

export async function generateMetadata() {
  const t = await getT();
  return {
    title: "Oakland Community Hub",
    description: t("app.description"),
    robots: { index: false, follow: false },
    appleWebApp: {
      capable: true,
      title: "Oakland Hub",
      statusBarStyle: "default",
    },
  };
}

export const viewport = {
  themeColor: "#FBFAF7",
  viewportFit: "cover",
};

export default async function RootLayout({ children }) {
  const lang = await getLang();
  return (
    <html lang={lang} className={`${displayFont.variable} ${bodyFont.variable}`}>
      <body>
        <InstallListener />
        <ServiceWorker />
        <LanguageProvider initialLang={lang}>
          {/* Phone-width column, centered on wider screens; the canvas shows on both sides */}
          <div className="max-w-[480px] mx-auto min-h-screen">{children}</div>
        </LanguageProvider>
        <PrivateAnalytics />
      </body>
    </html>
  );
}
