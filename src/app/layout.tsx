import type {Metadata} from 'next';
import './globals.css';
import { Source_Code_Pro } from 'next/font/google';
import { PrivacyConsent } from '@/components/PrivacyConsent';
import { Telemetry } from '@/components/Telemetry';
import { LegalLinks } from '@/components/LegalLinks';
import ClickSpark from '@/components/shellfolio/ClickSpark';
import { SmoothCursor } from '@/components/ui/smooth-cursor';

const sourceCodePro = Source_Code_Pro({
  subsets: ['latin'],
  variable: '--font-source-code-pro',
});

export const metadata: Metadata = {
  title: 'Peter Mölzer',
  description: 'An interactive terminal portfolio for Peter Mölzer.',
  icons: {
    icon: { url: '/images/favicon.png', type: 'image/png' },
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className={`${sourceCodePro.variable} font-body antialiased`}>
        <ClickSpark
          sparkColor="#fff"
          shape="line"
          easing="ease-in"
          layer="front"
          sparkCount={6}
          sparkSize={11}
          sparkWidth={2}
          sparkRadius={28}
          duration={900}
          randomness={1}
          gravity={0}
          spread={360}
          direction={0}
          glow={0.2}
          ring
        >
          {children}
        </ClickSpark>
        <SmoothCursor />
        <Telemetry />
        <PrivacyConsent />
        <LegalLinks />
      </body>
    </html>
  );
}
