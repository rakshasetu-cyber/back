import type { Metadata } from 'next';
import { QueryProvider } from '@/providers/QueryProvider';
import { CaptureProvider } from '@/context/CaptureContext';
import './globals.css';
export const metadata: Metadata={title:'RAKSHASETU | IPsec VPN Analysis',description:'Evidence-based IPsec metadata analysis'};
export default function RootLayout({children}:{children:React.ReactNode}) {
  return <html lang="en" className="h-full antialiased"><body className="min-h-full flex flex-col"><QueryProvider><CaptureProvider>{children}</CaptureProvider></QueryProvider></body></html>;
}
