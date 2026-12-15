import { Copy } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Toast, ToastDescription, ToastTitle } from '@/components/ui/toast';

interface Props {
  url: string;
  /** Pixel size of the QR code itself. The presenter screen needs at least 280. */
  size?: number;
  heading?: string;
}

export function QrPanel({ url, size = 280, heading = 'Scan to Vote' }: Props) {
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopyFailed(false);
      setCopied(true);
    } catch {
      setCopyFailed(true);
    }
  };

  return (
    <div className="flex flex-col items-center gap-1.5 text-center">
      <h2 className="text-2xl font-bold">{heading}</h2>
      {/* White background with a 4-module quiet zone keeps the code scannable on any theme. */}
      <div className="rounded-lg bg-white p-1 shadow-card" data-testid="qr-code">
        <QRCodeSVG value={url} size={Math.max(size, 100)} level="M" marginSize={4} bgColor="#ffffff" fgColor="#000000" title="QR code for the voting page" />
      </div>
      <p className="max-w-[320px] text-sm text-muted">
        Open your phone camera, point it at the code and tap the link to vote. No account is needed.
      </p>
      <a href={url} className="break-all text-sm font-semibold text-brand-700 underline">
        {url}
      </a>
      <Button variant="secondary" onClick={copy}>
        <Copy size={16} aria-hidden="true" />
        Copy voting link
      </Button>
      {copyFailed && (
        <p role="status" className="text-sm text-danger">
          Could not copy automatically. Select the link above and copy it.
        </p>
      )}
      <Toast open={copied} onOpenChange={setCopied} duration={3000}>
        <ToastTitle className="font-bold">Link copied</ToastTitle>
        <ToastDescription className="text-sm text-muted">The voting link is on your clipboard.</ToastDescription>
      </Toast>
    </div>
  );
}
