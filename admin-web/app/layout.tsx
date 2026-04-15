import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'License Manager',
  description: 'GCS License Management System',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
