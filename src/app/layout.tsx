
import type {Metadata, Viewport} from 'next';
import './globals.css';
import { FirebaseClientProvider } from '@/firebase';

/**
 * @fileOverview Layout Raíz con identidad jurídica y cultural Zenú.
 * Configura los metadatos oficiales para la APK según Acuerdo N°336 de 2014.
 */

export const metadata: Metadata = {
  title: 'RESGUARDO INDÍGENA ZENÚ DEL ALTO SAN JORGE',
  description: 'Sistema Oficial de Listado Censal - Acuerdo N°336 de 2014 - NIT: 900876151-8',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Censo Zenú ASJ',
  },
  icons: {
    icon: [
      { url: 'https://images.unsplash.com/photo-1756202637046-a237de29d2c7?w=32&h=32&fit=crop', sizes: '32x32' },
      { url: 'https://images.unsplash.com/photo-1756202637046-a237de29d2c7?w=192&h=192&fit=crop', sizes: '192x192' }
    ],
    apple: [
      { url: 'https://images.unsplash.com/photo-1756202637046-a237de29d2c7?w=180&h=180&fit=crop', sizes: '180x180' }
    ]
  }
};

export const viewport: Viewport = {
  themeColor: '#228B22',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=PT+Sans:ital,wght@0,400;0,700;1,400;1,700&display=swap" rel="stylesheet" />
        <link rel="manifest" href="/manifest.json" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="theme-color" content="#228B22" />
      </head>
      <body className="font-body antialiased">
        <FirebaseClientProvider>
          {children}
        </FirebaseClientProvider>
      </body>
    </html>
  );
}
