import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { ValidacionFormularios } from "@/components/validacion-formularios";
import { APP_DESCRIPCION, APP_NOMBRE } from "@/lib/marca";

// next/font descarga las fuentes en el build y las sirve localmente:
// en runtime no se necesita acceso a internet.
const geistSans = Geist({
  variable: "--font-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: { default: APP_NOMBRE, template: `%s · ${APP_NOMBRE}` },
  description: APP_DESCRIPCION,
  applicationName: APP_NOMBRE,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es-AR"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-background text-foreground">
        {children}
        <ValidacionFormularios />
      </body>
    </html>
  );
}
