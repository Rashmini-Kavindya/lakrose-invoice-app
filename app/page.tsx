"use client";

import React, { useState, useRef } from "react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import {
  Plus,
  Trash2,
  Download,
  RefreshCw,
  Languages,
  FileText,
  Eye,
  Edit3,
  Sun,
  Moon,
  User,
  Package,
  Sparkles,
  Minus,
  Phone,
  MapPin,
  Hash
} from "lucide-react";

interface Item {
  id: string;
  descriptionEn: string;
  descriptionSi: string;
  qty: number;
  unitPrice: number;
}

const BRAND_GREEN: [number, number, number] = [11, 93, 55]; // #0B5D37
const BRAND_GREEN_LIGHT: [number, number, number] = [22, 124, 74]; // lighter tone for gradient feel
const BRAND_GREEN_DARK: [number, number, number] = [6, 78, 45];
const BRAND_AMBER: [number, number, number] = [245, 158, 11]; // amber-500
const BRAND_AMBER_DARK: [number, number, number] = [180, 90, 10];
const LIGHT_BG: [number, number, number] = [248, 250, 252]; // slate-50
const TEXT_DARK: [number, number, number] = [30, 41, 59]; // slate-800
const TEXT_MUTED: [number, number, number] = [100, 116, 139]; // slate-500

export default function Home() {
  const [docType, setDocType] = useState<"INVOICE" | "QUOTATION">("INVOICE");
  const [docNumber, setDocNumber] = useState("INV-2026-0001");
  const [docDate, setDocDate] = useState(new Date().toISOString().split("T")[0]);
  const [dueDate, setDueDate] = useState("");

  // Client Details
  const [clientName, setClientName] = useState("");
  const [clientAddress, setClientAddress] = useState("");
  const [clientPhone, setClientPhone] = useState("");

  // Language & Theme State
  const [lang, setLang] = useState<"en" | "si">("en");
  const [darkMode, setDarkMode] = useState<boolean>(false);
  const [discountPercent, setDiscountPercent] = useState(0);

  // Mobile View Tab Toggle ('edit' | 'preview')
  const [activeTab, setActiveTab] = useState<"edit" | "preview">("edit");

  // Items List
  const [items, setItems] = useState<Item[]>([
    { id: "1", descriptionEn: "Chiavari Chairs (White)", descriptionSi: "වෙඩින් පුටු (සුදු)", qty: 1, unitPrice: 350 },
  ]);

  const previewRef = useRef<HTMLDivElement>(null);
  const [generating, setGenerating] = useState(false);

  const addItem = () => {
    setItems([
      ...items,
      { id: Date.now().toString(), descriptionEn: "", descriptionSi: "", qty: 1, unitPrice: 0 },
    ]);
  };

  const removeItem = (id: string) => {
    setItems(items.filter((item) => item.id !== id));
  };

  const updateItem = (id: string, field: keyof Item, value: string | number) => {
    setItems(
      items.map((item) => (item.id === id ? { ...item, [field]: value } : item))
    );
  };

  // Step qty up/down with easy-to-tap buttons instead of typing every time
  const stepQty = (id: string, delta: number) => {
    setItems(
      items.map((item) =>
        item.id === id ? { ...item, qty: Math.max(0, item.qty + delta) } : item
      )
    );
  };

  const subtotal = items.reduce((sum, item) => sum + item.qty * item.unitPrice, 0);
  const discountAmount = (subtotal * discountPercent) / 100;
  const grandTotal = subtotal - discountAmount;

  const fmt = (n: number) =>
    n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  // Try to load the logo as base64 so it can be embedded in the PDF.
  // Falls back silently (returns null) if the logo isn't reachable — the PDF
  // still generates fine without it, matching the onError fallback used on-screen.
  const loadLogoBase64 = async (): Promise<string | null> => {
    try {
      const res = await fetch("/Logo.jpg.jpeg");
      if (!res.ok) return null;
      const blob = await res.blob();
      return await new Promise((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result as string);
        reader.onerror = () => resolve(null);
        reader.readAsDataURL(blob);
      });
    } catch {
      return null;
    }
  };

  // ============================================================
  // TEXT-BASED, PAGINATED PDF GENERATION (jsPDF + autoTable)
  // Handles ANY number of items (10, 30, 40, 100+) safely:
  // - rows never get cut in half across a page break
  // - the table header repeats automatically on every new page
  // - no giant screenshots / canvas size limits to worry about
  // ============================================================
  const handleDownloadPDF = async () => {
    setGenerating(true);
    try {
      const pdf = new jsPDF("p", "mm", "a4");
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const margin = 12;
      const contentWidth = pageWidth - margin * 2;

      const logoBase64 = await loadLogoBase64();

      const headerTitle = docType === "INVOICE" ? t.invoice : t.quotation;
      const tagline = t.furnitureTagline;

      // ---- Reusable header banner, drawn on every page ----
      const drawHeader = () => {
        const bannerH = 26;

        // Soft drop-shadow illusion behind the banner
        pdf.setFillColor(210, 220, 216);
        pdf.roundedRect(margin + 0.8, 10.8, contentWidth, bannerH, 3, 3, "F");

        // Base banner
        pdf.setFillColor(...BRAND_GREEN);
        pdf.roundedRect(margin, 10, contentWidth, bannerH, 3, 3, "F");

        // Subtle lighter overlay strip to fake a gradient sheen across the top
        pdf.setFillColor(...BRAND_GREEN_LIGHT);
        pdf.roundedRect(margin, 10, contentWidth, bannerH * 0.42, 3, 3, "F");
        pdf.setFillColor(...BRAND_GREEN);
        pdf.rect(margin, 10 + bannerH * 0.42 - 3, contentWidth, bannerH * 0.58 + 3, "F");

        // Thin amber accent line along the bottom of the banner
        pdf.setFillColor(...BRAND_AMBER);
        pdf.rect(margin, 10 + bannerH - 1.2, contentWidth, 1.2, "F");

        let textX = margin + 6;
        if (logoBase64) {
          try {
            pdf.setFillColor(255, 255, 255);
            pdf.roundedRect(margin + 4, 13.5, 19, 19, 3, 3, "F");
            pdf.setDrawColor(...BRAND_AMBER);
            pdf.setLineWidth(0.4);
            pdf.roundedRect(margin + 4, 13.5, 19, 19, 3, 3, "S");
            pdf.addImage(logoBase64, margin + 5.5, 15, 16, 16);
            textX = margin + 27;
          } catch {
            // ignore bad image data, fall back to text-only header
          }
        }

        pdf.setFont("helvetica", "bold");
        pdf.setFontSize(13.5);
        pdf.setTextColor(255, 255, 255);
        pdf.text("LAKROSE ENTERPRISES", textX, 20);
        pdf.setFont("helvetica", "normal");
        pdf.setFontSize(8);
        pdf.setTextColor(224, 242, 233);
        pdf.text(tagline, textX, 25.5);

        pdf.setFont("helvetica", "bold");
        pdf.setFontSize(16);
        pdf.setTextColor(...BRAND_AMBER);
        pdf.text(headerTitle, pageWidth - margin - 6, 19, { align: "right" });

        pdf.setFontSize(8.5);
        pdf.setTextColor(255, 255, 255);
        pdf.text(`# ${docNumber}`, pageWidth - margin - 6, 25, { align: "right" });
        pdf.setTextColor(224, 242, 233);
        pdf.setFontSize(7.5);
        pdf.text(`${t.issueDate}: ${docDate}`, pageWidth - margin - 6, 29.5, { align: "right" });

        return 10 + bannerH + 8; // Y position where content can start
      };

      // ---- Reusable footer, drawn on every page ----
      const drawFooter = (pageNum: number, pageCount: number) => {
        const y = pageHeight - 12;
        pdf.setFillColor(...BRAND_AMBER);
        pdf.rect(margin, y - 6.2, contentWidth, 0.6, "F");
        pdf.setDrawColor(226, 232, 240);
        pdf.setLineWidth(0.2);
        pdf.setFont("helvetica", "bold");
        pdf.setFontSize(7.5);
        pdf.setTextColor(...BRAND_GREEN_DARK);
        pdf.text("LAKROSE ENTERPRISES", pageWidth / 2, y, { align: "center" });
        pdf.setFont("helvetica", "normal");
        pdf.setFontSize(7);
        pdf.setTextColor(...TEXT_MUTED);
        pdf.text(
          `Tel: 0715745858  |  Email: lakroseenterprises@gmail.com`,
          pageWidth / 2,
          y + 4,
          { align: "center" }
        );
        pdf.setFontSize(7);
        pdf.text(`${pageNum} / ${pageCount}`, pageWidth - margin, y + 4, { align: "right" });
      };

      let cursorY = drawHeader();

      // ---- Bill To / Details info boxes ----
      const boxW = (contentWidth - 6) / 2;
      const boxH = 30;

      pdf.setFillColor(...LIGHT_BG);
      pdf.roundedRect(margin, cursorY, boxW, boxH, 2.5, 2.5, "F");
      pdf.setFillColor(...BRAND_GREEN);
      pdf.roundedRect(margin, cursorY, 1.6, boxH, 1.6, 1.6, "F"); // left accent border

      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(8);
      pdf.setTextColor(...BRAND_GREEN_DARK);
      pdf.text(t.billTo.toUpperCase(), margin + 5, cursorY + 6);
      pdf.setDrawColor(...BRAND_AMBER);
      pdf.setLineWidth(0.5);
      pdf.line(margin + 5, cursorY + 8, margin + 16, cursorY + 8);

      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(8.5);
      pdf.setTextColor(...TEXT_DARK);
      pdf.text(clientName || "-", margin + 5, cursorY + 13);
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(7.5);
      pdf.setTextColor(...TEXT_MUTED);
      const addressLines = pdf.splitTextToSize(clientAddress || "-", boxW - 9);
      pdf.text(addressLines, margin + 5, cursorY + 18);
      pdf.text(`${t.phone}: ${clientPhone || "-"}`, margin + 5, cursorY + boxH - 4);

      const box2X = margin + boxW + 6;
      pdf.setFillColor(...LIGHT_BG);
      pdf.roundedRect(box2X, cursorY, boxW, boxH, 2.5, 2.5, "F");
      pdf.setFillColor(...BRAND_AMBER);
      pdf.roundedRect(box2X, cursorY, 1.6, boxH, 1.6, 1.6, "F");

      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(8);
      pdf.setTextColor(...BRAND_GREEN_DARK);
      pdf.text(t.details.toUpperCase(), box2X + 5, cursorY + 6);
      pdf.setDrawColor(...BRAND_AMBER);
      pdf.setLineWidth(0.5);
      pdf.line(box2X + 5, cursorY + 8, box2X + 16, cursorY + 8);

      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(7.5);
      pdf.setTextColor(...TEXT_DARK);
      pdf.text(`${t.issueDate}: ${docDate}`, box2X + 5, cursorY + 13);
      if (dueDate) pdf.text(`${t.dueDate}: ${dueDate}`, box2X + 5, cursorY + 18);
      pdf.setFont("helvetica", "bold");
      pdf.setTextColor(...BRAND_AMBER_DARK);
      pdf.text(`${t.status}: ${t.pending}`, box2X + 5, cursorY + boxH - 4);

      cursorY += boxH + 6;

      // ---- Items table (auto-paginates, header repeats per page, no row splitting) ----
      const head = [[
        "#",
        t.description,
        t.qty,
        t.unitPrice,
        `${t.amount} (LKR)`,
      ]];

      const body = items.map((item, idx) => [
        String(idx + 1).padStart(2, "0"),
        (lang === "en" ? item.descriptionEn : item.descriptionSi) ||
          (lang === "en" ? "Item Name" : "අයිතමයේ නම"),
        String(item.qty),
        fmt(item.unitPrice),
        fmt(item.qty * item.unitPrice),
      ]);

      autoTable(pdf, {
        head,
        body,
        startY: cursorY,
        margin: { left: margin, right: margin, bottom: 20 },
        theme: "striped",
        styles: {
          font: "helvetica",
          fontSize: 8,
          cellPadding: 3,
          textColor: TEXT_DARK,
          lineColor: [226, 232, 240],
          lineWidth: 0.1,
        },
        headStyles: {
          fillColor: BRAND_GREEN,
          textColor: [255, 255, 255],
          fontStyle: "bold",
          fontSize: 7.5,
          halign: "left",
        },
        alternateRowStyles: { fillColor: [241, 248, 244] },
        columnStyles: {
          0: { cellWidth: 10, halign: "center", textColor: [148, 163, 184] },
          1: { cellWidth: "auto", fontStyle: "bold" },
          2: { cellWidth: 18, halign: "center" },
          3: { cellWidth: 28, halign: "right" },
          4: { cellWidth: 32, halign: "right", fontStyle: "bold", textColor: BRAND_GREEN_DARK },
        },
        // Redraw the banner header + footer on every single page,
        // including any extra pages created purely by a long item list.
        didDrawPage: () => {
          const pageNumber = (pdf.internal as any).getCurrentPageInfo?.()?.pageNumber ?? pdf.internal.pages.length;
          if (pageNumber > 1) {
            drawHeader();
          }
        },
      });

      // finalY = where the table actually ended (works across however many pages it used)
      // @ts-expect-error - lastAutoTable is attached by the plugin at runtime
      let finalY: number = pdf.lastAutoTable.finalY + 8;

      // ---- Bank details + totals block ----
      const blockH = 42;
      if (finalY + blockH > pageHeight - 22) {
        pdf.addPage();
        drawHeader();
        finalY = 10 + 26 + 10;
      }

      const bankW = boxW;
      pdf.setFillColor(...LIGHT_BG);
      pdf.setDrawColor(226, 232, 240);
      pdf.setLineWidth(0.2);
      pdf.roundedRect(margin, finalY, bankW, blockH, 2.5, 2.5, "FD");
      pdf.setFillColor(...BRAND_GREEN);
      pdf.roundedRect(margin, finalY, 1.6, blockH, 1.6, 1.6, "F");
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(8);
      pdf.setTextColor(...BRAND_GREEN_DARK);
      pdf.text(`${t.bankDetails}:`, margin + 5, finalY + 6);
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(7.5);
      pdf.setTextColor(...TEXT_DARK);
      pdf.text(`${t.bankName}: Bank of Ceylon (BOC)`, margin + 5, finalY + 12);
      pdf.text(`${t.branch}: Mt.Lavinia`, margin + 5, finalY + 17);
      pdf.text(`${t.accName}: Lakrose Enterprises`, margin + 5, finalY + 22);
      pdf.text(`${t.accNo}: 94215363`, margin + 5, finalY + 27);
      pdf.setDrawColor(...BRAND_AMBER);
      pdf.setLineWidth(0.4);
      pdf.line(margin + 5, finalY + 31, margin + bankW - 5, finalY + 31);
      pdf.setFont("helvetica", "italic");
      pdf.setFontSize(6.8);
      pdf.setTextColor(...BRAND_GREEN_DARK);
      pdf.text(t.thankYou, margin + 5, finalY + 36);

      const totalsX = margin + bankW + 6;
      const totalsW = contentWidth - bankW - 6;
      let ty = finalY;

      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(8.5);
      pdf.setTextColor(...TEXT_MUTED);
      pdf.text(`${t.subtotal}:`, totalsX, ty + 5);
      pdf.setFont("helvetica", "bold");
      pdf.setTextColor(...TEXT_DARK);
      pdf.text(`Rs. ${fmt(subtotal)}`, totalsX + totalsW, ty + 5, { align: "right" });
      pdf.setDrawColor(226, 232, 240);
      pdf.line(totalsX, ty + 8, totalsX + totalsW, ty + 8);
      ty += 12;

      if (discountPercent > 0) {
        pdf.setFont("helvetica", "normal");
        pdf.setTextColor(225, 29, 72);
        pdf.text(`${t.discount} (${discountPercent}%):`, totalsX, ty + 3);
        pdf.text(`- Rs. ${fmt(discountAmount)}`, totalsX + totalsW, ty + 3, { align: "right" });
        pdf.line(totalsX, ty + 6, totalsX + totalsW, ty + 6);
        ty += 10;
      }

      // Soft shadow behind grand-total badge
      pdf.setFillColor(210, 220, 216);
      pdf.roundedRect(totalsX + 0.6, ty + 0.6, totalsW, 12, 2.5, 2.5, "F");
      // Two-tone fill to fake a subtle gradient on the grand total badge
      pdf.setFillColor(...BRAND_GREEN_DARK);
      pdf.roundedRect(totalsX, ty, totalsW, 12, 2.5, 2.5, "F");
      pdf.setFillColor(...BRAND_GREEN);
      pdf.roundedRect(totalsX, ty, totalsW, 6, 2.5, 2.5, "F");
      pdf.setFillColor(...BRAND_GREEN_DARK);
      pdf.rect(totalsX, ty + 4, totalsW, 8, "F");
      pdf.setFillColor(...BRAND_AMBER);
      pdf.rect(totalsX, ty + 10.6, totalsW, 1.4, "F");

      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(9);
      pdf.setTextColor(255, 255, 255);
      pdf.text(t.grandTotal + ":", totalsX + 4, ty + 7.5);
      pdf.text(`Rs. ${fmt(grandTotal)}`, totalsX + totalsW - 4, ty + 7.5, { align: "right" });

      // ---- Footer + page numbers on every page ----
      const pageCount = pdf.internal.pages.length;
      for (let i = 1; i <= pageCount; i++) {
        pdf.setPage(i);
        drawFooter(i, pageCount);
      }

      pdf.save(`${docType}_${docNumber}_LAKROSE.pdf`);
    } catch (error) {
      console.error("PDF generation failed:", error);
      alert(
        error instanceof Error
          ? `PDF generation failed: ${error.message}`
          : "PDF generation failed. Please try again."
      );
    } finally {
      setGenerating(false);
    }
  };

  // Language Dictionary
  const t = {
    en: {
      invoice: "INVOICE",
      quotation: "QUOTATION",
      billTo: "Bill To",
      details: "Document Details",
      issueDate: "Issue Date",
      dueDate: "Due / Valid Date",
      status: "Status",
      pending: "Pending",
      item: "Item",
      description: "Description",
      qty: "Qty",
      unitPrice: "Unit Price",
      amount: "Amount",
      subtotal: "Subtotal",
      discount: "Discount",
      grandTotal: "Grand Total",
      bankDetails: "Bank Details",
      bankName: "Bank",
      branch: "Branch",
      accName: "Account Name",
      accNo: "Account No",
      thankYou: "Thank you for your business!",
      customerName: "Customer / Company Name",
      phone: "Phone Number",
      address: "Address",
      addItem: "Add Item",
      download: "Download PDF",
      generating: "Generating PDF...",
      furnitureTagline: "Party & Event Items for Rent",
      editForm: "Edit Details",
      previewDoc: "Live Preview"
    },
    si: {
      invoice: "ඉන්වොයිසිය",
      quotation: "මිල ගණන් කැඳවීම",
      billTo: "පාරිභෝගික තොරතුරු",
      details: "ලේඛන විස්තර",
      issueDate: "නිකුත් කළ දිනය",
      dueDate: "අවසන් දිනය",
      status: "තත්වය",
      pending: "ගෙවිය යුතුයි",
      item: "අයිතමය",
      description: "විස්තරය",
      qty: "ප්‍රමාණය",
      unitPrice: "ඒකක මිල",
      amount: "මුළු එකතුව",
      subtotal: "එකතුව",
      discount: "වට්ටම්",
      grandTotal: "මුළු මුදල",
      bankDetails: "බැංකු විස්තර",
      bankName: "බැංකුව",
      branch: "ශාඛාව",
      accName: "ගිණුමේ නම",
      accNo: "ගිණුම් අංකය",
      thankYou: "ඔබගේ පාරිභෝගික සේවයට ස්තූතියි!",
      customerName: "පාරිභෝගිකයා / ආයතනයේ නම",
      phone: "දුරකථන අංකය",
      address: "ලිපිනය",
      addItem: "අයිතමයක් එකතු කරන්න",
      download: "PDF එක ඩවුන්ලෝඩ් කරන්න",
      generating: "PDF එක සකස් වෙමින් පවතී...",
      furnitureTagline: "පාර්ටි සහ උත්සව උපකරණ කුලියට",
      editForm: "විස්තර ඇතුළත් කරන්න",
      previewDoc: "PDF පෙරදසුන"
    }
  }[lang];

  return (
    <main className={`min-h-screen pb-28 transition-colors duration-300 font-sans ${darkMode ? "bg-slate-950 text-slate-100" : "bg-gradient-to-b from-slate-100 via-slate-50 to-slate-100 text-slate-800"}`}>

      {/* Top Bar / Header */}
      <header className={`sticky top-0 z-40 backdrop-blur-md border-b px-4 py-3 transition-colors duration-300 ${darkMode ? "bg-slate-900/80 border-slate-800" : "bg-white/80 border-slate-200 shadow-sm"}`}>
        <div className="max-w-7xl mx-auto flex justify-between items-center">

          {/* Logo & Branding */}
          <div className="flex items-center gap-3">
            <div className="relative group">
              <div className="absolute -inset-0.5 bg-gradient-to-r from-emerald-500 via-emerald-400 to-amber-500 rounded-xl blur opacity-40 group-hover:opacity-80 transition duration-300"></div>
              <div className={`relative p-1.5 rounded-xl border ${darkMode ? "bg-slate-900 border-slate-700" : "bg-white border-slate-100"}`}>
                <img
                  src="/Logo.jpg.jpeg"
                  alt="Logo"
                  onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }}
                  className="h-8 w-auto object-contain rounded-md"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center gap-1.5">
                <h1 className="font-extrabold text-base sm:text-lg tracking-tight bg-gradient-to-r from-emerald-700 via-emerald-500 to-amber-500 bg-clip-text text-transparent">
                  LAKROSE ENTERPRISES
                </h1>
                <span className="hidden sm:inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-gradient-to-r from-emerald-500/15 to-amber-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30">
                  <Sparkles className="w-2.5 h-2.5" /> PRO
                </span>
              </div>
              <p className="text-[10px] sm:text-xs text-slate-500 dark:text-slate-400 font-medium line-clamp-1">
                {t.furnitureTagline}
              </p>
            </div>
          </div>

          {/* Controls: Language + Theme Toggle */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => setDarkMode(!darkMode)}
              className={`p-2 rounded-xl border transition-all duration-200 ${
                darkMode
                  ? "bg-slate-800 border-slate-700 text-amber-400 hover:bg-slate-700"
                  : "bg-slate-100 border-slate-200 text-slate-600 hover:bg-slate-200 hover:shadow"
              }`}
              title="Toggle Theme"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              onClick={() => setLang(lang === "en" ? "si" : "en")}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white shadow-md shadow-amber-500/30 active:scale-95 transition-all"
            >
              <Languages className="w-3.5 h-3.5" />
              <span>{lang === "en" ? "English" : "සිංහල"}</span>
            </button>
          </div>

        </div>
      </header>

      <div className="max-w-7xl mx-auto px-3 sm:px-6 pt-4">

        {/* Mobile Tab Toggle */}
        <div className={`lg:hidden flex p-1 rounded-2xl border mb-4 ${darkMode ? "bg-slate-900 border-slate-800" : "bg-slate-200/60 border-slate-200 shadow-inner"}`}>
          <button
            onClick={() => setActiveTab("edit")}
            className={`flex-1 py-2.5 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all duration-200 ${
              activeTab === "edit"
                ? "bg-gradient-to-r from-emerald-600 to-emerald-700 text-white shadow-lg shadow-emerald-600/30"
                : darkMode ? "text-slate-400" : "text-slate-600"
            }`}
          >
            <Edit3 className="w-4 h-4" /> {t.editForm}
          </button>
          <button
            onClick={() => setActiveTab("preview")}
            className={`flex-1 py-2.5 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all duration-200 ${
              activeTab === "preview"
                ? "bg-gradient-to-r from-emerald-600 to-emerald-700 text-white shadow-lg shadow-emerald-600/30"
                : darkMode ? "text-slate-400" : "text-slate-600"
            }`}
          >
            <Eye className="w-4 h-4" /> {t.previewDoc}
          </button>
        </div>

        {/* Main Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">

          {/* LEFT: FORM INPUTS */}
          <div className={`${activeTab === "edit" ? "block" : "hidden"} lg:block lg:col-span-5 space-y-4`}>

            {/* Card 1: Document Meta */}
            <div className={`p-4 sm:p-5 rounded-2xl border transition-all duration-300 ${darkMode ? "bg-slate-900/90 border-slate-800 shadow-xl shadow-black/20" : "bg-white border-slate-200/80 shadow-xl shadow-slate-200/60 hover:shadow-2xl"}`}>
              <div className="flex items-center gap-2 pb-3 mb-3 border-b border-slate-200 dark:border-slate-800">
                <div className="p-1.5 rounded-lg bg-emerald-500/10">
                  <FileText className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                </div>
                <h2 className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">{t.details}</h2>
              </div>

              <div className="grid grid-cols-2 gap-3 mb-3">
                <div>
                  <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5 block">Type</label>
                  <select
                    value={docType}
                    onChange={(e) => setDocType(e.target.value as "INVOICE" | "QUOTATION")}
                    className={`w-full h-12 px-3 rounded-xl border text-sm font-bold outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition ${
                      darkMode ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-800"
                    }`}
                  >
                    <option value="INVOICE">{t.invoice}</option>
                    <option value="QUOTATION">{t.quotation}</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5 block">Doc Number</label>
                  <input
                    type="text"
                    value={docNumber}
                    onChange={(e) => setDocNumber(e.target.value)}
                    className={`w-full h-12 px-3 rounded-xl border text-sm outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition ${
                      darkMode ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-800"
                    }`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5 block">{t.issueDate}</label>
                  <input
                    type="date"
                    value={docDate}
                    onChange={(e) => setDocDate(e.target.value)}
                    className={`w-full h-12 px-3 rounded-xl border text-sm outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition ${
                      darkMode ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-800"
                    }`}
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5 block">{t.dueDate}</label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className={`w-full h-12 px-3 rounded-xl border text-sm outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition ${
                      darkMode ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-800"
                    }`}
                  />
                </div>
              </div>
            </div>

            {/* Card 2: Customer Details */}
            <div className={`p-4 sm:p-5 rounded-2xl border transition-all duration-300 ${darkMode ? "bg-slate-900/90 border-slate-800 shadow-xl shadow-black/20" : "bg-white border-slate-200/80 shadow-xl shadow-slate-200/60 hover:shadow-2xl"}`}>
              <div className="flex items-center gap-2 pb-3 mb-3 border-b border-slate-200 dark:border-slate-800">
                <div className="p-1.5 rounded-lg bg-emerald-500/10">
                  <User className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                </div>
                <h2 className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">{t.billTo}</h2>
              </div>

              <div className="space-y-3.5">
                <div>
                  <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5 flex items-center gap-1.5">
                    <User className="w-3 h-3" /> {t.customerName}
                  </label>
                  <input
                    type="text"
                    placeholder={t.customerName}
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    autoComplete="name"
                    className={`w-full h-12 px-3 rounded-xl border text-sm outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition ${
                      darkMode ? "bg-slate-800 border-slate-700 text-white placeholder-slate-500" : "bg-slate-50 border-slate-200 text-slate-800 placeholder-slate-400"
                    }`}
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5 flex items-center gap-1.5">
                    <Phone className="w-3 h-3" /> {t.phone}
                  </label>
                  <input
                    type="tel"
                    inputMode="tel"
                    placeholder="07X XXX XXXX"
                    value={clientPhone}
                    onChange={(e) => setClientPhone(e.target.value)}
                    autoComplete="tel"
                    className={`w-full h-12 px-3 rounded-xl border text-sm outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition ${
                      darkMode ? "bg-slate-800 border-slate-700 text-white placeholder-slate-500" : "bg-slate-50 border-slate-200 text-slate-800 placeholder-slate-400"
                    }`}
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5 flex items-center gap-1.5">
                    <MapPin className="w-3 h-3" /> {t.address}
                  </label>
                  <textarea
                    placeholder={t.address}
                    rows={2}
                    value={clientAddress}
                    onChange={(e) => setClientAddress(e.target.value)}
                    autoComplete="street-address"
                    className={`w-full p-3 rounded-xl border text-sm outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition resize-none ${
                      darkMode ? "bg-slate-800 border-slate-700 text-white placeholder-slate-500" : "bg-slate-50 border-slate-200 text-slate-800 placeholder-slate-400"
                    }`}
                  />
                </div>
              </div>
            </div>

            {/* Card 3: Items Table & Discounts */}
            <div className={`p-4 sm:p-5 rounded-2xl border transition-all duration-300 ${darkMode ? "bg-slate-900/90 border-slate-800 shadow-xl shadow-black/20" : "bg-white border-slate-200/80 shadow-xl shadow-slate-200/60 hover:shadow-2xl"}`}>
              <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded-lg bg-emerald-500/10">
                    <Package className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  </div>
                  <h2 className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">{t.item}</h2>
                </div>
                <button
                  onClick={addItem}
                  className="flex items-center gap-1 px-3.5 py-2.5 rounded-xl text-xs font-bold bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20 transition active:scale-95"
                >
                  <Plus className="w-3.5 h-3.5" /> {t.addItem}
                </button>
              </div>

              {lang === "en" && (
                <p className="text-[11px] text-slate-400 dark:text-slate-500 mb-3 -mt-1">
                  Tip: switch the language button at the top to fill item names in සිංහල instead.
                </p>
              )}

              <div className="space-y-3">
                {items.map((item, index) => (
                  <div
                    key={item.id}
                    className={`p-3.5 rounded-xl border transition-all ${
                      darkMode ? "bg-slate-800/60 border-slate-700/80" : "bg-slate-50/80 border-slate-200 hover:border-emerald-300/60"
                    }`}
                  >
                    <div className="flex justify-between items-center mb-2.5">
                      <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                        <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-emerald-600 text-white text-[10px]">{index + 1}</span>
                        {t.item} {index + 1}
                      </span>
                      {items.length > 1 && (
                        <button
                          onClick={() => removeItem(item.id)}
                          className="p-2 rounded-lg text-rose-500 hover:bg-rose-500/10 transition active:scale-95"
                          title="Remove item"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    {lang === "en" ? (
                      <input
                        type="text"
                        placeholder="Item Description (English)"
                        value={item.descriptionEn}
                        onChange={(e) => updateItem(item.id, "descriptionEn", e.target.value)}
                        className={`w-full h-11 px-3 mb-2.5 rounded-lg border text-sm outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 ${
                          darkMode ? "bg-slate-900 border-slate-700 text-white" : "bg-white border-slate-200 text-slate-800"
                        }`}
                      />
                    ) : (
                      <input
                        type="text"
                        placeholder="අයිතමයේ විස්තරය (සිංහලෙන්)"
                        value={item.descriptionSi}
                        onChange={(e) => updateItem(item.id, "descriptionSi", e.target.value)}
                        className={`w-full h-11 px-3 mb-2.5 rounded-lg border text-sm outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 ${
                          darkMode ? "bg-slate-900 border-slate-700 text-white" : "bg-white border-slate-200 text-slate-800"
                        }`}
                      />
                    )}

                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-1 block">{t.qty}</label>
                        <div className={`flex items-center rounded-lg border overflow-hidden ${
                          darkMode ? "bg-slate-900 border-slate-700" : "bg-white border-slate-200"
                        }`}>
                          <button
                            type="button"
                            onClick={() => stepQty(item.id, -1)}
                            className={`h-11 w-9 flex items-center justify-center shrink-0 active:scale-95 transition ${
                              darkMode ? "text-slate-300 hover:bg-slate-800" : "text-slate-500 hover:bg-slate-100"
                            }`}
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <input
                            type="number"
                            inputMode="decimal"
                            min={0}
                            value={item.qty}
                            onChange={(e) => updateItem(item.id, "qty", parseFloat(e.target.value) || 0)}
                            className={`w-full h-11 px-1 text-sm text-center outline-none bg-transparent ${
                              darkMode ? "text-white" : "text-slate-800"
                            }`}
                          />
                          <button
                            type="button"
                            onClick={() => stepQty(item.id, 1)}
                            className={`h-11 w-9 flex items-center justify-center shrink-0 active:scale-95 transition ${
                              darkMode ? "text-slate-300 hover:bg-slate-800" : "text-slate-500 hover:bg-slate-100"
                            }`}
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <div>
                        <label className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-1 block">{t.unitPrice}</label>
                        <div className={`flex items-center rounded-lg border overflow-hidden ${
                          darkMode ? "bg-slate-900 border-slate-700" : "bg-white border-slate-200"
                        }`}>
                          <span className={`h-11 px-2 flex items-center text-xs font-semibold shrink-0 border-r ${
                            darkMode ? "text-slate-400 border-slate-700" : "text-slate-400 border-slate-200"
                          }`}>Rs.</span>
                          <input
                            type="number"
                            inputMode="decimal"
                            min={0}
                            value={item.unitPrice}
                            onChange={(e) => updateItem(item.id, "unitPrice", parseFloat(e.target.value) || 0)}
                            className={`w-full h-11 px-2 text-sm outline-none bg-transparent ${
                              darkMode ? "text-white" : "text-slate-800"
                            }`}
                          />
                        </div>
                      </div>
                    </div>

                    <p className={`text-[11px] text-right mt-2 font-semibold ${darkMode ? "text-slate-400" : "text-slate-500"}`}>
                      = Rs. {(item.qty * item.unitPrice).toLocaleString("en-US", { minimumFractionDigits: 2 })}
                    </p>
                  </div>
                ))}
              </div>

              {/* Discount */}
              <div className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800">
                <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5 block">{t.discount}</label>
                <div className={`flex items-center rounded-xl border overflow-hidden ${
                  darkMode ? "bg-slate-800 border-slate-700" : "bg-slate-50 border-slate-200"
                }`}>
                  <input
                    type="number"
                    inputMode="decimal"
                    min={0}
                    max={100}
                    value={discountPercent}
                    onChange={(e) => setDiscountPercent(parseFloat(e.target.value) || 0)}
                    className={`w-full h-12 px-3 text-sm outline-none bg-transparent ${
                      darkMode ? "text-white" : "text-slate-800"
                    }`}
                  />
                  <span className={`h-12 px-3 flex items-center text-sm font-bold shrink-0 border-l ${
                    darkMode ? "text-amber-400 border-slate-700" : "text-amber-600 border-slate-200"
                  }`}>%</span>
                </div>
              </div>

            </div>

          </div>

          {/* RIGHT: LIVE PREVIEW CANVAS (on-screen only — the PDF is drawn natively, not from this screenshot) */}
          <div className={`${activeTab === "preview" ? "flex" : "hidden"} lg:flex lg:col-span-7 flex-col items-center overflow-x-auto`}>

            {/* View Container */}
            <div className={`p-3 sm:p-6 rounded-2xl border w-full flex justify-center overflow-x-auto transition-all duration-300 ${
              darkMode ? "bg-slate-900/60 border-slate-800" : "bg-gradient-to-br from-slate-200/60 to-slate-300/40 border-slate-300/60"
            }`}>

              {/* Print Paper Canvas FIXED CLEAN STYLING */}
              <div
                ref={previewRef}
                style={{
                  width: "794px",
                  minHeight: "1123px",
                  backgroundColor: "#ffffff",
                  color: "#1e293b",
                  padding: "40px",
                  boxShadow: "0 25px 60px -15px rgba(11,93,55,0.25), 0 10px 20px -10px rgba(0,0,0,0.15)",
                  fontFamily: "Arial, sans-serif",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between"
                }}
                className="rounded-lg relative box-border"
              >
                <div>
                  {/* PDF Banner Header */}
                  <div
                    style={{
                      background: "linear-gradient(135deg, #167C4A 0%, #0B5D37 55%, #064E2D 100%)",
                      color: "#ffffff",
                      padding: "24px",
                      borderBottom: "3px solid #F59E0B"
                    }}
                    className="rounded-2xl flex justify-between items-center mb-6 shadow-lg relative overflow-hidden"
                  >
                    {/* decorative soft circles for subtle depth */}
                    <div style={{ position: "absolute", top: "-40px", right: "-30px", width: "140px", height: "140px", borderRadius: "9999px", background: "rgba(255,255,255,0.06)" }} />
                    <div style={{ position: "absolute", bottom: "-50px", left: "40%", width: "120px", height: "120px", borderRadius: "9999px", background: "rgba(255,255,255,0.05)" }} />

                    <div className="flex items-center gap-3 relative">
                      <img
                        src="/Logo.jpg.jpeg"
                        alt="Lakrose Logo"
                        onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }}
                        style={{ height: "48px", width: "auto", border: "2px solid #F59E0B" }}
                        className="object-contain rounded-lg bg-white p-1"
                      />
                      <div>
                        <h2 className="text-xl font-black text-white tracking-wide" style={{ margin: 0 }}>LAKROSE ENTERPRISES</h2>
                        <p className="text-xs text-emerald-100 mt-1" style={{ margin: 0 }}>{t.furnitureTagline}</p>
                      </div>
                    </div>

                    <div className="text-right relative">
                      <h1 className="text-2xl font-black text-amber-400 tracking-wider" style={{ margin: 0 }}>
                        {docType === "INVOICE" ? t.invoice : t.quotation}
                      </h1>
                      <p className="text-xs font-bold text-white mt-1" style={{ margin: 0 }}># {docNumber}</p>
                      <p className="text-[11px] text-emerald-100 mt-0.5" style={{ margin: 0 }}>{t.issueDate}: {docDate}</p>
                    </div>
                  </div>

                  {/* Info Box */}
                  <div className="grid grid-cols-2 gap-4 mb-6">
                    <div className="p-4 bg-gradient-to-br from-slate-50 to-emerald-50/40 rounded-xl border-l-4 border-emerald-700 shadow-sm">
                      <h4 className="text-[11px] font-bold text-emerald-800 uppercase tracking-wider mb-2 border-b border-slate-200 pb-1">
                        {t.billTo}
                      </h4>
                      <p className="font-bold text-xs text-slate-900" style={{ margin: 0 }}>{clientName || "-"}</p>
                      <p className="text-[11px] text-slate-600 mt-1 whitespace-pre-line" style={{ margin: 0 }}>{clientAddress || "-"}</p>
                      <p className="text-[11px] text-slate-600 mt-1" style={{ margin: 0 }}>{t.phone}: {clientPhone || "-"}</p>
                    </div>

                    <div className="p-4 bg-gradient-to-br from-slate-50 to-amber-50/40 rounded-xl border-l-4 border-amber-500 shadow-sm">
                      <h4 className="text-[11px] font-bold text-emerald-800 uppercase tracking-wider mb-2 border-b border-slate-200 pb-1">
                        {t.details}
                      </h4>
                      <p className="text-[11px] text-slate-700" style={{ margin: 0 }}><span className="text-slate-400">{t.issueDate}:</span> {docDate}</p>
                      {dueDate && <p className="text-[11px] text-slate-700 mt-1" style={{ margin: 0 }}><span className="text-slate-400">{t.dueDate}:</span> {dueDate}</p>}
                      <p className="text-[11px] text-slate-700 mt-1" style={{ margin: 0 }}><span className="text-slate-400">{t.status}:</span> <strong className="text-amber-600">{t.pending}</strong></p>
                    </div>
                  </div>

                  {/* Items Table */}
                  <table className="w-full text-left mb-6 border-collapse overflow-hidden rounded-lg">
                    <thead>
                      <tr style={{ background: "linear-gradient(90deg, #0B5D37, #167C4A)" }} className="text-white text-[11px] uppercase tracking-wider">
                        <th className="p-3 rounded-l-lg w-10">#</th>
                        <th className="p-3">{t.description}</th>
                        <th className="p-3 text-center w-16">{t.qty}</th>
                        <th className="p-3 text-right w-28">{t.unitPrice}</th>
                        <th className="p-3 text-right rounded-r-lg w-36">{t.amount} (LKR)</th>
                      </tr>
                    </thead>
                    <tbody className="text-xs divide-y divide-slate-200">
                      {items.map((item, idx) => (
                        <tr key={item.id} className="hover:bg-emerald-50/40 even:bg-slate-50/60">
                          <td className="p-3 text-slate-400">{String(idx + 1).padStart(2, "0")}</td>
                          <td className="p-3 font-semibold text-slate-800">
                            {lang === "en" ? (item.descriptionEn || "Item Name") : (item.descriptionSi || "අයිතමයේ නම")}
                          </td>
                          <td className="p-3 text-center text-slate-600">{item.qty}</td>
                          <td className="p-3 text-right text-slate-600">{item.unitPrice.toLocaleString("en-US", { minimumFractionDigits: 2 })}</td>
                          <td className="p-3 text-right font-bold text-emerald-800">{(item.qty * item.unitPrice).toLocaleString("en-US", { minimumFractionDigits: 2 })}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  {/* Calculations & Bank Details */}
                  <div className="flex justify-between items-start gap-6 pt-2 mb-8">
                    <div className="w-1/2 p-4 bg-gradient-to-br from-slate-50 to-slate-100/60 rounded-xl border border-slate-200 text-[11px] shadow-sm">
                      <h4 className="font-bold text-emerald-800 mb-1">{t.bankDetails}:</h4>
                      <p className="text-slate-700" style={{ margin: 0 }}><strong>{t.bankName}:</strong> Bank of Ceylon (BOC)</p>
                      <p className="text-slate-700 mt-0.5" style={{ margin: 0 }}><strong>{t.branch}:</strong> Mt.Lavinia</p>
                      <p className="text-slate-700 mt-0.5" style={{ margin: 0 }}><strong>{t.accName}:</strong> Lakrose Enterprises</p>
                      <p className="text-slate-700 mt-0.5" style={{ margin: 0 }}><strong>{t.accNo}:</strong> 94215363</p>
                      <p className="text-[10px] text-slate-400 mt-3 pt-2 border-t border-slate-200 italic" style={{ margin: 0 }}>{t.thankYou}</p>
                    </div>

                    <div className="w-5/12 text-xs space-y-2">
                      <div className="flex justify-between py-1 border-b border-slate-200 text-slate-600">
                        <span>{t.subtotal}:</span>
                        <span className="font-bold text-slate-800">Rs. {subtotal.toLocaleString("en-US", { minimumFractionDigits: 2 })}</span>
                      </div>
                      {discountPercent > 0 && (
                        <div className="flex justify-between py-1 border-b border-slate-200 text-rose-600">
                          <span>{t.discount} ({discountPercent}%):</span>
                          <span>- Rs. {discountAmount.toLocaleString("en-US", { minimumFractionDigits: 2 })}</span>
                        </div>
                      )}
                      <div
                        style={{ background: "linear-gradient(135deg, #167C4A, #064E2D)", borderBottom: "3px solid #F59E0B" }}
                        className="flex justify-between p-3 text-white rounded-xl font-bold text-xs shadow-lg mt-2"
                      >
                        <span>{t.grandTotal}:</span>
                        <span>Rs. {grandTotal.toLocaleString("en-US", { minimumFractionDigits: 2 })}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Document Footer */}
                <div className="text-center text-[10px] text-slate-400 border-t-2 border-amber-500/70 pt-3 mt-auto">
                  <strong className="text-emerald-800">LAKROSE ENTERPRISES</strong> &bull; {t.furnitureTagline}<br/>
                  Tel: 0715745858 &bull; Email: lakroseenterprises@gmail.com
                </div>

              </div>

            </div>

          </div>

        </div>

      </div>

      {/* Floating Action Bar / Download Button */}
      <div className={`fixed bottom-0 left-0 right-0 p-3 sm:p-4 z-50 backdrop-blur-md border-t transition-colors duration-300 ${
        darkMode ? "bg-slate-900/90 border-slate-800" : "bg-white/90 border-slate-200 shadow-[0_-4px_20px_-6px_rgba(0,0,0,0.1)]"
      }`}>
        <div className="max-w-md mx-auto">
          <button
            onClick={handleDownloadPDF}
            disabled={generating}
            className="w-full py-3 px-6 rounded-2xl font-bold text-sm text-white bg-gradient-to-r from-amber-500 via-amber-600 to-amber-500 hover:from-amber-600 hover:to-amber-700 shadow-lg shadow-amber-500/30 active:scale-[0.98] transition-all flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {generating ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>{t.generating}</span>
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                <span>{t.download}</span>
                <Sparkles className="w-3.5 h-3.5 opacity-70" />
              </>
            )}
          </button>
        </div>
      </div>

    </main>
  );
}