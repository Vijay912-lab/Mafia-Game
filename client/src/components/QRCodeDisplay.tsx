import React from 'react';
import { QRCodeSVG } from 'qrcode.react';

interface QRCodeDisplayProps {
  roomCode: string;
}

export default function QRCodeDisplay({ roomCode }: QRCodeDisplayProps) {
  const joinUrl = `${window.location.origin}?code=${roomCode}`;

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="bg-white p-3 rounded-xl shadow-lg">
        <QRCodeSVG
          value={joinUrl}
          size={140}
          bgColor="#ffffff"
          fgColor="#0a0a0f"
          level="M"
          includeMargin={false}
        />
      </div>
      <p className="text-xs text-slate-400 text-center">
        Scan to join
      </p>
    </div>
  );
}
