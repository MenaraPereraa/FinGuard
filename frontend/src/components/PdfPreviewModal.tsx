'use client';

import { Download, X } from "lucide-react";

interface PdfPreviewModalProps {
  url: string | null;
  filename: string;
  isDarkMode: boolean;
  onClose: () => void;
}

export default function PdfPreviewModal({ url, filename, isDarkMode, onClose }: PdfPreviewModalProps) {
  if (!url) return null;

  const download = () => {
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/70 p-4">
      <div className={`flex h-[88vh] w-full max-w-5xl flex-col rounded-2xl border shadow-2xl ${isDarkMode ? "border-gray-700 bg-[#1e293b]" : "border-gray-200 bg-white"}`}>
        <div className={`flex items-center justify-between border-b px-5 py-4 ${isDarkMode ? "border-gray-700" : "border-gray-200"}`}>
          <div>
            <p className="font-semibold">PDF Preview</p>
            <p className="text-xs text-gray-400">Inspect the report before downloading</p>
          </div>
          <button type="button" onClick={onClose} className={`rounded-lg p-2 ${isDarkMode ? "hover:bg-gray-800" : "hover:bg-gray-100"}`} aria-label="Close PDF preview"><X className="h-4 w-4" /></button>
        </div>
        <iframe title="PDF report preview" src={url} className="min-h-0 flex-1 bg-gray-200" />
        <div className={`flex justify-end gap-2 border-t px-5 py-4 ${isDarkMode ? "border-gray-700" : "border-gray-200"}`}>
          <button type="button" onClick={onClose} className={`rounded-xl border px-4 py-2 text-xs font-semibold ${isDarkMode ? "border-gray-700 hover:bg-gray-800" : "border-gray-200 hover:bg-gray-50"}`}>Close</button>
          <button type="button" onClick={download} className="flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"><Download className="h-4 w-4" />Download PDF</button>
        </div>
      </div>
    </div>
  );
}
