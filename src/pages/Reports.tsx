import { useState, useEffect, useRef } from "react";
import { FileText, Table, Download, AlertTriangle } from "lucide-react";
import { api } from "../utils/api";
import { defaultInvoicePrefix } from "../utils/invoicePrefix";
import { useAppStore } from "../store/useAppStore";
import { Project } from "../types";
import {
  formatDate,
  formatHoursMinutes,
  billableSecs,
  roundMoney,
  toDateInputValue,
} from "../utils/dateUtils";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import ExcelJS from "exceljs";
import { btn, inputClass, pageClass } from "../components/styles";
import {
  Field,
  Notice,
  PageHeader,
  Pagination,
  Segmented,
  Select,
  Switch,
} from "../components/ui";

interface SessionRow {
  id: number;
  project_id: number;
  project_name: string;
  start_time: string;
  end_time: string | null;
  duration_seconds: number;
  notes: string;
  hourly_rate: number;
  currency: string;
  color: string;
}

interface Settings {
  freelancer_name: string;
  company_name: string;
  vat_number: string;
  address: string;
  invoice_prefix: string;
  default_currency: string;
  invoice_counter: string;
  tax_enabled: string;
  tax_rate: string;
  tax_label: string;
}

interface LineItem {
  projectId: number;
  name: string;
  secs: number;
  hourly_rate: number;
  currency: string;
  color: string;
  amount: number;
}

type ReportMode = "timesheet" | "invoice";

// Every project, archived ones included, the settings, and the sessions in the
// period: with "All projects", those of archived projects are left out; a
// project chosen by name, archived or not, brings all its sessions.
async function loadReport(
  selectedProject: number | "all",
  startDate: string,
  endDate: string,
) {
  const projects = (await api.projects.getAllIncludingArchived()) as Project[];
  const settings = (await api.settings.getAll()) as Settings;
  const start = new Date(`${startDate}T00:00:00`).toISOString();
  const end = new Date(`${endDate}T23:59:59`).toISOString();
  const sessions = (
    selectedProject === "all"
      ? await api.sessions.getByDateRangeActiveOnly(start, end)
      : await api.sessions.getByDateRange(start, end)
  ) as SessionRow[];
  return { projects, settings, sessions };
}

export default function Reports() {
  const scrollRef = useRef<HTMLDivElement>(null);
  const { projects, setProjects } = useAppStore();
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [mode, setMode] = useState<ReportMode>("timesheet");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [autoInvoiceNumber, setAutoInvoiceNumber] = useState("");
  const [autoInvoiceCounter, setAutoInvoiceCounter] = useState(0);
  const [isInvoiceNumberManual, setIsInvoiceNumberManual] = useState(false);
  const [includeSessionDetail, setIncludeSessionDetail] = useState(false);
  const [pageSize, setPageSize] = useState(25);

  const [selectedProject, setSelectedProject] = useState<number | "all">("all");
  const [startDate, setStartDate] = useState(() => {
    const d = new Date();
    d.setDate(1);
    return toDateInputValue(d);
  });
  const [endDate, setEndDate] = useState(() => {
    return toDateInputValue(new Date());
  });

  // The page belongs to the filters and view it was chosen with: when they
  // change, it goes back to 1 in the same render, without an effect.
  const filters = `${selectedProject} ${startDate} ${endDate} ${pageSize} ${mode}`;
  const [page, setPage] = useState({ filters, number: 1 });
  if (page.filters !== filters) setPage({ filters, number: 1 });
  const currentPage = page.filters === filters ? page.number : 1;
  const setCurrentPage = (number: number) => setPage({ filters, number });

  // The report on screen belongs to the filters it was loaded for; until the
  // current ones arrive, the page shows that it is loading.
  const request = `${selectedProject} ${startDate} ${endDate}`;
  const [loaded, setLoaded] = useState("");
  const loading = loaded !== request;

  useEffect(() => {
    let current = true;
    loadReport(selectedProject, startDate, endDate).then((report) => {
      if (!current) return;
      setProjects(report.projects);
      setSettings(report.settings);

      const counter = parseInt(report.settings.invoice_counter || "0") + 1;
      const prefix = report.settings.invoice_prefix || defaultInvoicePrefix();
      const generated = `${prefix}${String(counter).padStart(3, "0")}`;
      setInvoiceNumber(generated);
      setAutoInvoiceNumber(generated);
      setAutoInvoiceCounter(counter);
      setIsInvoiceNumberManual(false);

      setSessions(report.sessions);
      setLoaded(request);
    });
    return () => {
      current = false;
    };
  }, [selectedProject, startDate, endDate, request, setProjects]);

  // Scroll to top of content area on page change
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0, behavior: "instant" });
  }, [currentPage]);

  const filtered =
    selectedProject === "all"
      ? sessions
      : sessions.filter((s) => s.project_id === selectedProject);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paginatedFiltered =
    mode === "timesheet"
      ? filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize)
      : filtered;

  // Sum of ceiled values per session — used for display and billing
  const totalBillableSecs = filtered.reduce(
    (acc, s) => acc + billableSecs(s.duration_seconds),
    0,
  );

  // One line per project, keyed by id because project names are not unique.
  // Each line amount is rounded to cents and totals are sums of those lines.
  const lineItems: LineItem[] = Object.values(
    filtered.reduce(
      (acc, s) => {
        if (!acc[s.project_id])
          acc[s.project_id] = {
            projectId: s.project_id,
            name: s.project_name,
            secs: 0,
            hourly_rate: s.hourly_rate,
            currency: s.currency,
            color: s.color,
            amount: 0,
          };
        acc[s.project_id].secs += billableSecs(s.duration_seconds);
        return acc;
      },
      {} as Record<number, LineItem>,
    ),
  ).map((item) => ({
    ...item,
    amount: roundMoney((item.secs / 3600) * item.hourly_rate),
  }));

  // Projects can bill in different currencies: amounts are kept per currency
  // and never summed across them. Invoices require a single currency.
  const amountsByCurrency = lineItems.reduce(
    (acc, item) => {
      acc[item.currency] = roundMoney((acc[item.currency] || 0) + item.amount);
      return acc;
    },
    {} as Record<string, number>,
  );
  const currencies = Object.keys(amountsByCurrency);
  const isMixedCurrency = currencies.length > 1;
  const currency = currencies[0] || settings?.default_currency || "";
  const totalAmount = amountsByCurrency[currency] ?? 0;

  // ─── TAX CALCULATIONS ──────────────────────────────────
  const taxEnabled = settings?.tax_enabled === "1";
  const taxRate = parseFloat(settings?.tax_rate || "0");
  const taxLabel = settings?.tax_label || "VAT";
  const taxOf = (amount: number) => roundMoney(amount * (taxRate / 100));
  const withTax = (amount: number) => roundMoney(amount + taxOf(amount));
  const taxAmount = mode === "invoice" && taxEnabled ? taxOf(totalAmount) : 0;
  const totalWithTax = roundMoney(totalAmount + taxAmount);

  const formatMoney = (pick: (subtotal: number) => number = (a) => a) =>
    currencies.length === 0
      ? `${currency} 0.00`
      : currencies
          .map((c) => `${c} ${pick(amountsByCurrency[c]).toFixed(2)}`)
          .join(" + ");

  const grouped = paginatedFiltered.reduce(
    (acc, session) => {
      const date = formatDate(session.start_time);
      if (!acc[date]) acc[date] = [];
      acc[date].push(session);
      return acc;
    },
    {} as Record<string, SessionRow[]>,
  );

  const sortedDates = Object.keys(grouped).sort((a, b) => {
    const [da, ma, ya] = a.split("/").map(Number);
    const [db, mb, yb] = b.split("/").map(Number);
    return (
      new Date(yb, mb - 1, db).getTime() - new Date(ya, ma - 1, da).getTime()
    );
  });

  // ─── PDF EXPORT ────────────────────────────────────────

  const exportPDF = async () => {
    const doc = new jsPDF();
    const s = settings;

    const periodStr = `${startDate} to ${endDate}`;
    const projectName =
      selectedProject === "all"
        ? "All Projects"
        : projects.find((p) => p.id === selectedProject)?.name || "";

    doc.setFontSize(10);
    doc.setTextColor(100, 100, 100);

    let currentY = 20;

    if (s?.freelancer_name) {
      doc.text(s.freelancer_name, 14, currentY);
      currentY += 5;
    }
    if (s?.company_name) {
      doc.text(s.company_name, 14, currentY);
      currentY += 5;
    }
    if (s?.address) {
      s.address
        .split("\n")
        .filter((l) => l.trim() !== "")
        .forEach((line) => {
          doc.text(line.trim(), 14, currentY);
          currentY += 5;
        });
    }
    if (s?.vat_number) {
      doc.text(`Tax No: ${s.vat_number}`, 14, currentY);
      currentY += 5;
    }

    const titleY = currentY + 8;

    doc.setFontSize(14);
    doc.setTextColor(30, 30, 30);

    if (mode === "invoice") {
      doc.text("INVOICE", 14, titleY);
      doc.setFontSize(10);
      doc.setTextColor(100, 100, 100);
      doc.text(`Invoice No: ${invoiceNumber}`, 14, titleY + 7);
      doc.text(`Period: ${periodStr}`, 14, titleY + 14);
      doc.text(`Project: ${projectName}`, 14, titleY + 19);

      const clientProject =
        selectedProject !== "all"
          ? projects.find((p) => p.id === Number(selectedProject))
          : null;

      if (clientProject?.client_details) {
        doc.setFontSize(10);
        doc.setTextColor(30, 30, 30);
        doc.text("Bill To:", 120, 28);
        doc.setTextColor(100, 100, 100);
        clientProject.client_details
          .split("\n")
          .filter((l) => l.trim() !== "")
          .forEach((line, i) => {
            doc.text(line.trim(), 120, 33 + i * 5);
          });
      } else if (selectedProject === "all") {
        doc.setFontSize(10);
        doc.setTextColor(150, 150, 150);
        doc.text("(Select a specific project", 120, 28);
        doc.text("to show client details)", 120, 33);
      }
    } else {
      doc.text("TIMESHEET", 14, titleY);
      doc.setFontSize(10);
      doc.setTextColor(100, 100, 100);
      doc.text(`Period: ${periodStr}`, 14, titleY + 7);
      doc.text(`Project: ${projectName}`, 14, titleY + 12);
    }

    const tableY = titleY + (mode === "invoice" ? 30 : 22);

    if (mode === "timesheet") {
      autoTable(doc, {
        startY: tableY,
        head: [["Date", "Project", "Start", "End", "Duration", "Notes"]],
        body: filtered.map((s) => [
          formatDate(s.start_time),
          s.project_name,
          new Date(s.start_time).toLocaleTimeString("en-GB", {
            hour: "2-digit",
            minute: "2-digit",
          }),
          s.end_time
            ? new Date(
                new Date(s.start_time).getTime() +
                  billableSecs(s.duration_seconds) * 1000,
              ).toLocaleTimeString("en-GB", {
                hour: "2-digit",
                minute: "2-digit",
              })
            : "-",
          formatHoursMinutes(billableSecs(s.duration_seconds)),
          s.notes || "",
        ]),
        foot: [["", "", "", "", formatHoursMinutes(totalBillableSecs), ""]],
        headStyles: { fillColor: [15, 118, 110] },
        footStyles: {
          fillColor: [240, 240, 240],
          textColor: [30, 30, 30],
          fontStyle: "bold",
        },
        styles: { fontSize: 9 },
      });
    } else {
      const rows = lineItems.map((item) => {
        return [
          item.name,
          formatHoursMinutes(item.secs),
          `${item.currency} ${item.hourly_rate.toFixed(2)}/hr`,
          `${item.currency} ${item.amount.toFixed(2)}`,
        ];
      });

      const footRows: string[][] = [];
      if (taxEnabled) {
        footRows.push([
          "",
          formatHoursMinutes(totalBillableSecs),
          "SUBTOTAL",
          `${currency} ${totalAmount.toFixed(2)}`,
        ]);
        footRows.push([
          "",
          "",
          `${taxLabel} (${taxRate}%)`,
          `${currency} ${taxAmount.toFixed(2)}`,
        ]);
        footRows.push([
          "",
          "",
          "TOTAL",
          `${currency} ${totalWithTax.toFixed(2)}`,
        ]);
      } else {
        footRows.push([
          "",
          formatHoursMinutes(totalBillableSecs),
          "TOTAL",
          `${currency} ${totalAmount.toFixed(2)}`,
        ]);
      }

      autoTable(doc, {
        startY: tableY,
        head: [["Project", "Hours", "Rate", "Amount"]],
        body: rows,
        foot: footRows,
        headStyles: { fillColor: [15, 118, 110] },
        footStyles: {
          fillColor: [240, 240, 240],
          textColor: [30, 30, 30],
          fontStyle: "bold",
        },
        styles: { fontSize: 9 },
      });

      // ── Optional session detail section ──
      if (includeSessionDetail && filtered.length > 0) {
        const detailY =
          (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable
            .finalY + 12;

        doc.setFontSize(11);
        doc.setTextColor(30, 30, 30);
        doc.text("Session Detail", 14, detailY);

        autoTable(doc, {
          startY: detailY + 4,
          head: [["Date", "Project", "Start", "End", "Duration", "Notes"]],
          body: filtered.map((s) => [
            formatDate(s.start_time),
            s.project_name,
            new Date(s.start_time).toLocaleTimeString("en-GB", {
              hour: "2-digit",
              minute: "2-digit",
            }),
            s.end_time
              ? new Date(
                  new Date(s.start_time).getTime() +
                    billableSecs(s.duration_seconds) * 1000,
                ).toLocaleTimeString("en-GB", {
                  hour: "2-digit",
                  minute: "2-digit",
                })
              : "-",
            formatHoursMinutes(billableSecs(s.duration_seconds)),
            s.notes || "",
          ]),
          headStyles: { fillColor: [90, 89, 83] },
          styles: { fontSize: 8 },
        });
      }
    }

    // ── Footer ──
    const pageCount = (
      doc as jsPDF & { internal: { getNumberOfPages: () => number } }
    ).internal.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      doc.setFontSize(8);
      doc.setTextColor(180, 180, 180);
      doc.text(
        "Generated with Jurnataru",
        14,
        doc.internal.pageSize.height - 8,
      );
    }

    const safeInvoiceNumber = invoiceNumber.replace(/[^a-zA-Z0-9-_]/g, "_");
    const filename =
      mode === "invoice"
        ? `invoice_${safeInvoiceNumber}_${startDate}_${endDate}.pdf`
        : `timesheet_${startDate}_${endDate}.pdf`;

    doc.save(filename);
    await commitInvoiceNumber();
  };

  // Marks the auto-generated invoice number as used. Saving the counter value
  // (rather than incrementing it) makes re-exporting the same invoice, or
  // exporting it as both PDF and Excel, reuse the number instead of skipping.
  const commitInvoiceNumber = async () => {
    if (mode !== "invoice" || isInvoiceNumberManual) return;
    const saved = parseInt(settings?.invoice_counter || "0");
    if (autoInvoiceCounter <= saved) return;
    await api.settings.update("invoice_counter", String(autoInvoiceCounter));
    setSettings((prev) =>
      prev ? { ...prev, invoice_counter: String(autoInvoiceCounter) } : prev,
    );
  };

  const isInvoiceNumberUsed =
    !isInvoiceNumberManual &&
    autoInvoiceCounter > 0 &&
    autoInvoiceCounter <= parseInt(settings?.invoice_counter || "0");

  // ─── EXCEL EXPORT ──────────────────────────────────────

  const exportExcel = async () => {
    const wb = new ExcelJS.Workbook();
    const safeInvoiceNumber = invoiceNumber.replace(/[^a-zA-Z0-9-_]/g, "_");

    if (mode === "timesheet") {
      const ws = wb.addWorksheet("Timesheet");
      ws.columns = [
        { key: "date", width: 14 },
        { key: "project", width: 24 },
        { key: "start", width: 10 },
        { key: "end", width: 10 },
        { key: "duration", width: 12 },
        { key: "readable", width: 10 },
        { key: "notes", width: 30 },
      ];

      const headerRow = ws.addRow([
        "Date",
        "Project",
        "Start",
        "End",
        "Duration (h)",
        "Duration",
        "Notes",
      ]);
      headerRow.eachCell((cell) => {
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FF0F766E" },
        };
        cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
        cell.alignment = { vertical: "middle", horizontal: "center" };
      });

      filtered.forEach((s) => {
        const secs = billableSecs(s.duration_seconds);
        const row = ws.addRow([
          formatDate(s.start_time),
          s.project_name,
          new Date(s.start_time).toLocaleTimeString("en-GB", {
            hour: "2-digit",
            minute: "2-digit",
          }),
          s.end_time
            ? new Date(
                new Date(s.start_time).getTime() + secs * 1000,
              ).toLocaleTimeString("en-GB", {
                hour: "2-digit",
                minute: "2-digit",
              })
            : "-",
          parseFloat((secs / 3600).toFixed(2)),
          formatHoursMinutes(secs),
          s.notes || "",
        ]);
        row.getCell(5).numFmt = "0.00";
        row.getCell(5).alignment = { horizontal: "right" };
        row.getCell(6).alignment = { horizontal: "right" };
        row.eachCell((cell) => {
          cell.border = {
            bottom: { style: "thin", color: { argb: "FFE5E7EB" } },
          };
        });
      });

      const totalRow = ws.addRow([
        "TOTAL",
        "",
        "",
        "",
        parseFloat((totalBillableSecs / 3600).toFixed(2)),
        formatHoursMinutes(totalBillableSecs),
        "",
      ]);
      totalRow.eachCell((cell) => {
        cell.font = { bold: true };
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFF3F4F6" },
        };
      });
      totalRow.getCell(5).numFmt = "0.00";
      totalRow.getCell(5).alignment = { horizontal: "right" };
      totalRow.getCell(6).alignment = { horizontal: "right" };

      // ── Footer ──
      ws.addRow([]);
      const footerRow = ws.addRow([
        "Generated with Jurnataru",
        "",
        "",
        "",
        "",
        "",
        "",
      ]);
      footerRow.getCell(1).font = {
        size: 8,
        color: { argb: "FFB0B0B0" },
        italic: true,
      };

      const filename = `timesheet_${startDate}_${endDate}.xlsx`;
      const buffer = await wb.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
    } else {
      const ws = wb.addWorksheet("Invoice");
      const clientProject =
        selectedProject !== "all"
          ? projects.find((p) => p.id === Number(selectedProject))
          : null;

      ws.columns = [
        { key: "a", width: 28 },
        { key: "b", width: 12 },
        { key: "c", width: 12 },
        { key: "d", width: 16 },
        { key: "e", width: 16 },
      ];

      // ── Freelancer + Client details ──
      const freelancerLines: string[] = [];
      if (settings?.freelancer_name)
        freelancerLines.push(settings.freelancer_name);
      if (settings?.company_name) freelancerLines.push(settings.company_name);
      if (settings?.address) {
        settings.address
          .split("\n")
          .filter((l) => l.trim())
          .forEach((l) => freelancerLines.push(l.trim()));
      }
      if (settings?.vat_number)
        freelancerLines.push(`Tax No: ${settings.vat_number}`);

      const clientLines: string[] = [];
      if (clientProject?.client_details) {
        clientProject.client_details
          .split("\n")
          .filter((l) => l.trim())
          .forEach((l) => clientLines.push(l.trim()));
      }

      const maxLines = Math.max(freelancerLines.length, clientLines.length + 1);
      for (let i = 0; i < maxLines; i++) {
        const leftText = freelancerLines[i] || "";
        const row = ws.addRow([
          leftText,
          "",
          i === 0 ? "Bill To:" : clientLines[i] || "",
          "",
        ]);
        if (i === 0 && clientLines.length > 0)
          row.getCell(3).font = { bold: true };
        if (i > 0 && clientLines[i]) row.getCell(3).value = clientLines[i];
      }

      ws.addRow([]);

      // ── Invoice title ──
      const invTitleRow = ws.addRow(["INVOICE", "", "", ""]);
      invTitleRow.getCell(1).font = { bold: true, size: 14 };
      ws.addRow([`Invoice No: ${invoiceNumber}`, "", "", ""]);
      ws.addRow([`Period: ${startDate} to ${endDate}`, "", "", ""]);
      ws.addRow([
        `Project: ${selectedProject === "all" ? "All Projects" : projects.find((p) => p.id === Number(selectedProject))?.name || ""}`,
        "",
        "",
        "",
      ]);
      ws.addRow([]);

      // ── Table header ──
      const tableHeader = ws.addRow([
        "Description",
        "Hours (h)",
        "Duration",
        "Rate",
        "Amount",
      ]);
      tableHeader.eachCell((cell) => {
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FF0F766E" },
        };
        cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
        cell.alignment = { vertical: "middle", horizontal: "center" };
      });

      // ── Line items by project ──
      lineItems.forEach((data) => {
        // Amount from exact billable time, not from the 2-decimal hours shown
        const hours = parseFloat((data.secs / 3600).toFixed(2));
        const row = ws.addRow([
          data.name,
          hours,
          formatHoursMinutes(data.secs),
          data.hourly_rate,
          data.amount,
        ]);
        row.getCell(2).numFmt = "0.00";
        row.getCell(2).alignment = { horizontal: "right" };
        row.getCell(3).alignment = { horizontal: "right" };
        row.getCell(4).numFmt = `"${data.currency} "0.00`;
        row.getCell(4).alignment = { horizontal: "right" };
        row.getCell(5).numFmt = `"${data.currency} "0.00`;
        row.getCell(5).alignment = { horizontal: "right" };
        row.eachCell((cell) => {
          cell.border = {
            bottom: { style: "thin", color: { argb: "FFE5E7EB" } },
          };
        });
      });

      ws.addRow([]);

      const totalHours = parseFloat((totalBillableSecs / 3600).toFixed(2));

      if (taxEnabled) {
        const subtotalRow = ws.addRow([
          "SUBTOTAL",
          totalHours,
          formatHoursMinutes(totalBillableSecs),
          "",
          parseFloat(totalAmount.toFixed(2)),
        ]);
        subtotalRow.eachCell((cell) => {
          cell.font = { bold: true };
          cell.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: "FFF3F4F6" },
          };
        });
        subtotalRow.getCell(2).numFmt = "0.00";
        subtotalRow.getCell(2).alignment = { horizontal: "right" };
        subtotalRow.getCell(3).alignment = { horizontal: "right" };
        subtotalRow.getCell(5).numFmt = `"${currency} "0.00`;
        subtotalRow.getCell(5).alignment = { horizontal: "right" };

        const taxRow = ws.addRow([
          `${taxLabel} (${taxRate}%)`,
          "",
          "",
          "",
          parseFloat(taxAmount.toFixed(2)),
        ]);
        taxRow.eachCell((cell) => {
          cell.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: "FFF3F4F6" },
          };
        });
        taxRow.getCell(5).numFmt = `"${currency} "0.00`;
        taxRow.getCell(5).alignment = { horizontal: "right" };

        const grandTotalRow = ws.addRow([
          "TOTAL",
          "",
          "",
          "",
          parseFloat(totalWithTax.toFixed(2)),
        ]);
        grandTotalRow.eachCell((cell) => {
          cell.font = { bold: true, size: 11 };
          cell.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: "FFE0EAFF" },
          };
        });
        grandTotalRow.getCell(5).numFmt = `"${currency} "0.00`;
        grandTotalRow.getCell(5).alignment = { horizontal: "right" };
      } else {
        const totalRow = ws.addRow([
          "TOTAL",
          totalHours,
          formatHoursMinutes(totalBillableSecs),
          "",
          parseFloat(totalAmount.toFixed(2)),
        ]);
        totalRow.eachCell((cell) => {
          cell.font = { bold: true };
          cell.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: "FFF3F4F6" },
          };
        });
        totalRow.getCell(2).numFmt = "0.00";
        totalRow.getCell(2).alignment = { horizontal: "right" };
        totalRow.getCell(3).alignment = { horizontal: "right" };
        totalRow.getCell(5).numFmt = `"${currency} "0.00`;
        totalRow.getCell(5).alignment = { horizontal: "right" };
      }

      // ── Session detail — same sheet, below invoice (optional) ──
      if (includeSessionDetail) {
        ws.addRow([]);
        ws.addRow([]);

        const sectionTitleRow = ws.addRow(["Session Detail", "", "", ""]);
        sectionTitleRow.getCell(1).font = {
          bold: true,
          size: 12,
          color: { argb: "FF5A5953" },
        };
        ws.addRow([]);

        const detailHeader = ws.addRow([
          "Date",
          "Project",
          "Hours (h)",
          "Duration",
          "Notes",
        ]);
        detailHeader.eachCell((cell) => {
          cell.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: "FF5A5953" },
          };
          cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
          cell.alignment = { vertical: "middle", horizontal: "center" };
        });

        filtered.forEach((s) => {
          const secs = billableSecs(s.duration_seconds);
          const row = ws.addRow([
            formatDate(s.start_time),
            s.project_name,
            parseFloat((secs / 3600).toFixed(2)),
            formatHoursMinutes(secs),
            s.notes || "",
          ]);
          row.getCell(3).numFmt = "0.00";
          row.getCell(3).alignment = { horizontal: "right" };
          row.getCell(4).alignment = { horizontal: "right" };
          row.eachCell((cell) => {
            cell.border = {
              bottom: { style: "thin", color: { argb: "FFE5E7EB" } },
            };
          });
        });
      }

      // ── Footer ──
      ws.addRow([]);
      const footerRow = ws.addRow(["Generated with Jurnataru", "", "", "", ""]);
      footerRow.getCell(1).font = {
        size: 8,
        color: { argb: "FFB0B0B0" },
        italic: true,
      };

      const filename = `invoice_${safeInvoiceNumber}_${startDate}_${endDate}.xlsx`;
      const buffer = await wb.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
      await commitInvoiceNumber();
    }
  };

  // ─── RENDER ────────────────────────────────────────────

  const clientProject =
    selectedProject !== "all"
      ? projects.find((p) => p.id === selectedProject)
      : undefined;
  const projectName =
    selectedProject === "all" ? "All Projects" : clientProject?.name || "";
  const lines = (text?: string) =>
    (text || "")
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
  const timeRange = (s: SessionRow) => {
    const fmt = (d: Date) =>
      d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
    const start = new Date(s.start_time);
    if (!s.end_time) return fmt(start);
    const end = new Date(
      start.getTime() + billableSecs(s.duration_seconds) * 1000,
    );
    return `${fmt(start)} – ${fmt(end)}`;
  };

  // Grand total: with tax only when tax is enabled in Settings
  const formatTotal = () => formatMoney(taxEnabled ? withTax : undefined);

  const exportBlock =
    filtered.length === 0 ? null : mode === "invoice" && isMixedCurrency ? (
      <Notice
        tone="warning"
        icon={AlertTriangle}
        title={`These sessions use different currencies (${currencies.join(", ")})`}
      >
        An invoice can only have one currency. Select a single project to export
        it.
      </Notice>
    ) : (
      <div
        className={`flex gap-2 ${mode === "invoice" ? "flex-col" : "flex-wrap"}`}
      >
        <button onClick={exportPDF} className={btn.primary}>
          <Download size={16} strokeWidth={2} />
          Export PDF
        </button>
        <button onClick={exportExcel} className={btn.secondary}>
          Export Excel
        </button>
      </div>
    );

  return (
    <div ref={scrollRef} className={`${pageClass} h-full overflow-y-auto`}>
      <PageHeader
        title="Reports"
        subtitle="Timesheets and invoices from your tracked sessions."
        actions={
          <Segmented
            label="Report type"
            value={mode}
            onChange={setMode}
            options={[
              { value: "timesheet", label: "Timesheet", icon: Table },
              { value: "invoice", label: "Invoice", icon: FileText },
            ]}
          />
        }
      />

      {/* Filters */}
      <div className="flex flex-wrap items-end gap-3">
        <Field
          label="Project"
          htmlFor="report-project"
          className="min-w-[200px] flex-[1_1_220px]"
        >
          <Select
            id="report-project"
            value={selectedProject}
            onChange={(e) =>
              setSelectedProject(
                e.target.value === "all" ? "all" : Number(e.target.value),
              )
            }
          >
            <option value="all">All projects</option>
            {projects.map((p) => {
              const label = p.is_active ? p.name : `${p.name} (archived)`;
              return (
                <option key={p.id} value={p.id}>
                  {label.length > 50 ? label.slice(0, 50) + "…" : label}
                </option>
              );
            })}
          </Select>
        </Field>

        <Field label="Period" htmlFor="report-from">
          <div className="flex h-10 items-center rounded-lg border border-field bg-surface pr-1 transition-colors focus-within:border-accent focus-within:ring-3 focus-within:ring-accent/15 hover:border-ink/25">
            <input
              id="report-from"
              type="date"
              aria-label="From"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="h-full bg-transparent px-3 text-sm focus:outline-none"
            />
            <span className="text-faint">–</span>
            <input
              type="date"
              aria-label="To"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="h-full bg-transparent px-3 text-sm focus:outline-none"
            />
          </div>
        </Field>

        {mode === "invoice" ? (
          <>
            <Field label="Invoice no." htmlFor="invoice-no" className="w-44">
              <input
                id="invoice-no"
                type="text"
                value={invoiceNumber}
                onChange={(e) => {
                  setInvoiceNumber(e.target.value);
                  setIsInvoiceNumberManual(
                    e.target.value !== autoInvoiceNumber,
                  );
                }}
                className={`${inputClass} tabular-nums`}
              />
            </Field>
            <Switch
              label="Session detail"
              checked={includeSessionDetail}
              onChange={setIncludeSessionDetail}
            />
          </>
        ) : (
          <Field label="Per page" htmlFor="report-page-size" className="w-24">
            <Select
              id="report-page-size"
              value={pageSize}
              onChange={(e) => setPageSize(Number(e.target.value))}
            >
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </Select>
          </Field>
        )}
      </div>

      {mode === "invoice" && (isInvoiceNumberManual || isInvoiceNumberUsed) && (
        <p
          className={`-mt-3 text-xs ${isInvoiceNumberManual ? "text-amber-700" : "text-faint"}`}
        >
          {isInvoiceNumberManual
            ? "Custom invoice number: the automatic counter will not advance."
            : "This number was already exported. Change project or period for a new one."}
        </p>
      )}

      {loading ? (
        <div className="flex h-40 items-center justify-center text-sm text-faint">
          Loading…
        </div>
      ) : mode === "invoice" ? (
        // ─── INVOICE: preview + summary ───
        <div className="flex flex-wrap items-start gap-6">
          <div className="min-w-0 flex-[999_1_480px] rounded-xl bg-canvas p-4 sm:p-7">
            {filtered.length === 0 ? (
              <div className="flex h-60 items-center justify-center text-sm text-faint">
                No sessions found for this period.
              </div>
            ) : (
              <article
                aria-label="Invoice preview"
                className="mx-auto flex max-w-[640px] flex-col gap-7 rounded bg-surface px-8 py-9 text-xs lg:px-11 lg:py-10 leading-[18px] text-ink-2 shadow-[0_1px_3px_rgba(28,27,25,0.08),0_8px_24px_rgba(28,27,25,0.06)]"
              >
                <div className="flex flex-wrap justify-between gap-6">
                  <div className="flex flex-col">
                    {settings?.freelancer_name && (
                      <span className="font-semibold text-ink">
                        {settings.freelancer_name}
                      </span>
                    )}
                    {settings?.company_name && (
                      <span>{settings.company_name}</span>
                    )}
                    {lines(settings?.address).map((l, i) => (
                      <span key={i}>{l}</span>
                    ))}
                    {settings?.vat_number && (
                      <span className="text-faint">
                        Tax No: {settings.vat_number}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-col items-end text-right">
                    <span className="text-xl font-bold leading-[26px] tracking-[0.04em] text-ink">
                      INVOICE
                    </span>
                    <span className="tabular-nums">{invoiceNumber}</span>
                    <span className="text-faint">
                      {formatDate(`${startDate}T12:00:00`)} –{" "}
                      {formatDate(`${endDate}T12:00:00`)}
                    </span>
                    <span className="text-faint">{projectName}</span>
                  </div>
                </div>

                <div className="flex flex-col">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.08em] text-faint">
                    Bill to
                  </span>
                  {clientProject?.client_details ? (
                    lines(clientProject.client_details).map((l, i) => (
                      <span
                        key={i}
                        className={i === 0 ? "font-semibold text-ink" : ""}
                      >
                        {l}
                      </span>
                    ))
                  ) : (
                    <span className="text-amber-700">
                      {selectedProject === "all"
                        ? "Select a specific project to show client details."
                        : "No client details on this project — add them in Edit project."}
                    </span>
                  )}
                </div>

                <div className="flex flex-col">
                  <table className="w-full tabular-nums">
                    <thead>
                      <tr className="border-b-[1.5px] border-ink text-[10px] uppercase tracking-[0.06em] text-muted">
                        <th className="py-2 pr-3 text-left font-semibold">
                          Project
                        </th>
                        <th className="whitespace-nowrap px-3 py-2 text-right font-semibold">
                          Hours
                        </th>
                        <th className="whitespace-nowrap px-3 py-2 text-right font-semibold">
                          Rate
                        </th>
                        <th className="whitespace-nowrap py-2 pl-3 text-right font-semibold">
                          Amount
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {lineItems.map((item) => (
                        <tr
                          key={item.projectId}
                          className="border-b border-line-soft"
                        >
                          <td className="py-2.5 pr-3 text-ink">{item.name}</td>
                          <td className="whitespace-nowrap px-3 py-2.5 text-right">
                            {formatHoursMinutes(item.secs)}
                          </td>
                          <td className="whitespace-nowrap px-3 py-2.5 text-right">
                            {item.currency} {item.hourly_rate.toFixed(2)}
                          </td>
                          <td className="whitespace-nowrap py-2.5 pl-3 text-right text-ink">
                            {item.currency} {item.amount.toFixed(2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <div className="flex flex-col items-end gap-1.5 pt-3 tabular-nums">
                    {taxEnabled && (
                      <>
                        <div className="flex gap-6">
                          <span className="text-muted">Subtotal</span>
                          <span className="w-28 text-right">
                            {formatMoney()}
                          </span>
                        </div>
                        <div className="flex gap-6">
                          <span className="text-muted">
                            {taxLabel} ({taxRate}%)
                          </span>
                          <span className="w-28 text-right">
                            {formatMoney(taxOf)}
                          </span>
                        </div>
                      </>
                    )}
                    <div className="flex gap-6 border-t border-line pt-1.5 text-sm font-bold text-ink">
                      <span>Total</span>
                      <span className="w-32 text-right">{formatTotal()}</span>
                    </div>
                  </div>
                </div>

                {includeSessionDetail && (
                  <div className="flex flex-col">
                    <span className="pb-2 text-[11px] font-semibold text-ink">
                      Session detail
                    </span>
                    {filtered.map((s) => (
                      <div
                        key={s.id}
                        className="grid grid-cols-[72px_88px_minmax(0,1fr)_56px] gap-3 border-b border-line-soft py-1.5 text-[11px] tabular-nums"
                      >
                        <span>{formatDate(s.start_time)}</span>
                        <span className="text-muted">{timeRange(s)}</span>
                        <span className="truncate">
                          {s.project_name}
                          {s.notes && (
                            <span className="text-faint"> · {s.notes}</span>
                          )}
                        </span>
                        <span className="text-right">
                          {formatHoursMinutes(billableSecs(s.duration_seconds))}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <span className="text-[9px] text-faint/70">
                  Generated with Jurnataru
                </span>
              </article>
            )}
          </div>

          <aside
            aria-label="Summary"
            className="flex flex-[1_1_260px] flex-col gap-3.5 rounded-xl border border-line p-5"
          >
            <h2 className="text-[15px] font-semibold">Summary</h2>
            <dl className="flex flex-col gap-2.5 text-sm tabular-nums">
              <div className="flex justify-between gap-4">
                <dt className="text-muted">Sessions</dt>
                <dd>{filtered.length}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted">Billable time</dt>
                <dd>{formatHoursMinutes(totalBillableSecs)}</dd>
              </div>
              {taxEnabled && (
                <>
                  <div className="flex justify-between gap-4">
                    <dt className="text-muted">Subtotal</dt>
                    <dd className="text-right">{formatMoney()}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-muted">
                      {taxLabel} ({taxRate}%)
                    </dt>
                    <dd className="text-right">{formatMoney(taxOf)}</dd>
                  </div>
                </>
              )}
            </dl>
            <div className="flex flex-col gap-0.5 border-t border-line-soft pt-3.5">
              <span className="text-xs font-medium text-muted">Total due</span>
              <span className="text-[28px] font-semibold leading-[34px] tracking-tight tabular-nums">
                {formatTotal()}
              </span>
            </div>
            {exportBlock}
            {filtered.length > 0 && !isInvoiceNumberManual && (
              <p className="text-xs text-faint">
                {invoiceNumber} is marked as used when you export.
              </p>
            )}
          </aside>
        </div>
      ) : (
        // ─── TIMESHEET: totals + table ───
        <>
          <div className="flex flex-wrap gap-4">
            {[
              { label: "Sessions", value: String(filtered.length) },
              {
                label: "Billable time",
                value: formatHoursMinutes(totalBillableSecs),
              },
              { label: "Amount", value: formatMoney() },
            ].map((stat) => (
              <div
                key={stat.label}
                className="flex flex-[1_1_180px] flex-col gap-1 rounded-xl border border-line px-5 py-4"
              >
                <span className="text-xs font-medium text-muted">
                  {stat.label}
                </span>
                <span className="text-[22px] font-semibold tracking-tight tabular-nums">
                  {stat.value}
                </span>
              </div>
            ))}
          </div>

          {filtered.length === 0 ? (
            <div className="flex h-32 items-center justify-center text-sm text-faint">
              No sessions found for this period.
            </div>
          ) : (
            <div className="shrink-0 overflow-x-auto rounded-xl border border-line">
              <table className="w-full min-w-[560px] text-sm">
                <thead>
                  <tr className="border-b border-line-soft text-left text-xs font-medium text-faint">
                    <th className="py-2.5 pl-5 pr-3 font-medium">Date</th>
                    <th className="px-3 py-2.5 font-medium">Project</th>
                    <th className="px-3 py-2.5 font-medium">Time</th>
                    <th className="px-3 py-2.5 font-medium">Notes</th>
                    <th className="py-2.5 pl-3 pr-5 text-right font-medium">
                      Duration
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {sortedDates.map((date) =>
                    grouped[date].map((session, i) => (
                      <tr
                        key={session.id}
                        className={
                          i === 0
                            ? "border-t border-line-soft first:border-t-0"
                            : ""
                        }
                      >
                        <td className="py-2.5 pl-5 pr-3 align-top text-ink-2 tabular-nums">
                          {i === 0 ? date : ""}
                        </td>
                        <td className="px-3 py-2.5">
                          <span className="flex items-center gap-2.5 font-medium">
                            <span
                              className="h-2 w-2 shrink-0 rounded-full"
                              style={{ backgroundColor: session.color }}
                            />
                            {session.project_name}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-[13px] text-muted tabular-nums">
                          {timeRange(session)}
                        </td>
                        <td className="px-3 py-2.5 text-[13px] text-muted">
                          {session.notes}
                        </td>
                        <td className="py-2.5 pl-3 pr-5 text-right font-semibold tabular-nums">
                          {formatHoursMinutes(
                            billableSecs(session.duration_seconds),
                          )}
                        </td>
                      </tr>
                    )),
                  )}
                </tbody>
                <tfoot>
                  <tr className="border-t border-line bg-canvas/60">
                    <td
                      colSpan={4}
                      className="py-3 pl-5 pr-3 text-sm font-semibold"
                    >
                      Total
                    </td>
                    <td className="py-3 pl-3 pr-5 text-right font-semibold tabular-nums">
                      {formatHoursMinutes(totalBillableSecs)}
                    </td>
                  </tr>
                </tfoot>
              </table>

              {totalPages > 1 && (
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line-soft px-5 py-3">
                  <p className="text-xs text-muted tabular-nums">
                    Showing {(currentPage - 1) * pageSize + 1}–
                    {Math.min(currentPage * pageSize, filtered.length)} of{" "}
                    {filtered.length} sessions
                  </p>
                  <Pagination
                    page={currentPage}
                    totalPages={totalPages}
                    onChange={setCurrentPage}
                  />
                </div>
              )}
            </div>
          )}

          {exportBlock}
        </>
      )}
    </div>
  );
}
