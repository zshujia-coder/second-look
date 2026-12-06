"use client";
export default function PrintButton() {
  return (
    <button type="button" className="btn" onClick={() => window.print()} title="Print it, or choose “Save as PDF” in the print window">
      Print my evidence
    </button>
  );
}
