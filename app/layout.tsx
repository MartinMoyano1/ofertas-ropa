import type { Metadata, Viewport } from 'next';
import { Barlow, Barlow_Condensed } from 'next/font/google';
import './globals.css';

const body = Barlow({ subsets: ['latin'], weight: ['400', '500', '700'], variable: '--font-body' });
const display = Barlow_Condensed({ subsets: ['latin'], weight: ['700', '800'], variable: '--font-display' });

export const metadata: Metadata = {
  title: 'Rebajas en tu talle',
  description: 'Ropa y zapatillas de marca con 30% de descuento o más en tiendas de Argentina, actualizado todos los días.',
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#ffd60a' };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-AR" className={`${body.variable} ${display.variable}`}>
      <body>{children}</body>
    </html>
  );
}
