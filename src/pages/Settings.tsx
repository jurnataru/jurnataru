import { useState, useEffect } from "react";
import { Save, Check, ScrollText } from "lucide-react";
import { api } from "../utils/api";
import { defaultInvoicePrefix } from "../utils/invoicePrefix";
import {
  btn,
  inputClass,
  pageClass,
  textareaClass,
} from "../components/styles";
import { Field, PageHeader, Select, Switch } from "../components/ui";
import Modal from "../components/Modal";

const CURRENCIES = [
  "GBP",
  "EUR",
  "USD",
  "CAD",
  "AUD",
  "CHF",
  "JPY",
  "SEK",
  "NOK",
  "DKK",
];

export default function Settings() {
  const [freelancerName, setFreelancerName] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [taxNumber, setTaxNumber] = useState("");
  const [address, setAddress] = useState("");
  const [defaultCurrency, setDefaultCurrency] = useState("GBP");
  const [invoicePrefix, setInvoicePrefix] = useState(defaultInvoicePrefix);
  const [taxEnabled, setTaxEnabled] = useState(false);
  const [taxRate, setTaxRate] = useState("20");
  const [taxLabel, setTaxLabel] = useState("VAT");
  const [loading, setLoading] = useState(true);
  const [saved, setSaved] = useState(false);
  const [version, setVersion] = useState("");
  const [licences, setLicences] = useState<string | null | undefined>();

  useEffect(() => {
    const loadSettings = async () => {
      const s = (await api.settings.getAll()) as Record<string, string>;
      setFreelancerName(s.freelancer_name || "");
      setCompanyName(s.company_name || "");
      setTaxNumber(s.vat_number || "");
      setAddress(s.address || "");
      setDefaultCurrency(s.default_currency || "GBP");
      setInvoicePrefix(s.invoice_prefix || defaultInvoicePrefix());
      setTaxEnabled(s.tax_enabled === "1");
      setTaxRate(s.tax_rate || "20");
      setTaxLabel(s.tax_label || "VAT");
      setVersion(await api.getVersion());
      setLoading(false);
    };
    loadSettings();
  }, []);

  const handleSave = async () => {
    await api.settings.update("freelancer_name", freelancerName);
    await api.settings.update("company_name", companyName);
    await api.settings.update("vat_number", taxNumber);
    await api.settings.update("address", address);
    await api.settings.update("default_currency", defaultCurrency);
    await api.settings.update("invoice_prefix", invoicePrefix);
    await api.settings.update("tax_enabled", taxEnabled ? "1" : "0");
    await api.settings.update("tax_rate", taxRate);
    await api.settings.update("tax_label", taxLabel);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-faint">
        Loading…
      </div>
    );
  }

  return (
    <div className="flex min-h-full flex-col">
      <div className={`${pageClass} flex-1`}>
        <PageHeader
          title="Settings"
          subtitle="Your details appear on generated timesheets and invoices."
        />

        <div className="flex max-w-4xl flex-col">
          <SettingsSection
            title="Your details"
            description="Shown in the header of every invoice."
          >
            <Field label="Full name" htmlFor="set-name">
              <input
                id="set-name"
                type="text"
                value={freelancerName}
                onChange={(e) => setFreelancerName(e.target.value)}
                placeholder="e.g. John Smith"
                className={inputClass}
              />
            </Field>
            <Field label="Company / trading name" htmlFor="set-company">
              <input
                id="set-company"
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="e.g. Smith Design Studio"
                className={inputClass}
              />
            </Field>
            <Field
              label="Tax number"
              htmlFor="set-tax-number"
              hint="VAT, EIN, ABN or equivalent."
            >
              <input
                id="set-tax-number"
                type="text"
                value={taxNumber}
                onChange={(e) => setTaxNumber(e.target.value)}
                placeholder="e.g. GB123456789"
                className={inputClass}
              />
            </Field>
            <Field label="Address" htmlFor="set-address">
              <textarea
                id="set-address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder={"e.g. 123 High Street\nLondon"}
                rows={3}
                className={`${textareaClass} resize-none`}
              />
            </Field>
          </SettingsSection>

          <SettingsSection
            title="Invoices"
            description="Defaults for new projects and invoice numbering."
          >
            <Field label="Default currency" htmlFor="set-currency">
              <Select
                id="set-currency"
                value={defaultCurrency}
                onChange={(e) => setDefaultCurrency(e.target.value)}
              >
                {CURRENCIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </Field>
            <Field
              label="Invoice number prefix"
              htmlFor="set-prefix"
              hint={
                <>
                  Invoices will be numbered{" "}
                  <span className="tabular-nums text-ink-3">
                    {invoicePrefix}001, {invoicePrefix}002…
                  </span>
                </>
              }
            >
              <input
                id="set-prefix"
                type="text"
                value={invoicePrefix}
                onChange={(e) => setInvoicePrefix(e.target.value)}
                placeholder={`e.g. ${defaultInvoicePrefix()}`}
                className={inputClass}
              />
            </Field>
          </SettingsSection>

          <SettingsSection
            title="Tax"
            description="When enabled, tax is calculated and shown on every invoice."
          >
            <Switch
              label="Apply tax to invoices"
              checked={taxEnabled}
              onChange={setTaxEnabled}
            />
            {taxEnabled && (
              <div className="flex flex-wrap gap-4">
                <Field
                  label="Label"
                  htmlFor="set-tax-label"
                  hint="As printed on the invoice."
                  className="flex-[2_1_200px]"
                >
                  <input
                    id="set-tax-label"
                    type="text"
                    value={taxLabel}
                    onChange={(e) => setTaxLabel(e.target.value)}
                    placeholder="e.g. VAT, IVA, GST"
                    className={inputClass}
                  />
                </Field>
                <Field
                  label="Rate"
                  htmlFor="set-tax-rate"
                  className="flex-[1_1_120px]"
                >
                  <div className="relative">
                    <input
                      id="set-tax-rate"
                      type="number"
                      min="0"
                      max="100"
                      step="0.1"
                      value={taxRate}
                      onChange={(e) => setTaxRate(e.target.value)}
                      className={`${inputClass} pr-8 tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none`}
                    />
                    <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-faint">
                      %
                    </span>
                  </div>
                </Field>
              </div>
            )}
          </SettingsSection>

          <SettingsSection
            title="About"
            description="Jurnataru is free software: you can use, share and change it under the GNU General Public License, version 3."
          >
            <p className="text-sm text-ink-2">Jurnataru {version}</p>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => api.openLicense()}
                className={`${btn.secondary} w-fit`}
              >
                <ScrollText size={15} />
                License (GPL-3.0)
              </button>
              <button
                onClick={() =>
                  api.getThirdPartyLicences().then((text) => setLicences(text))
                }
                className={`${btn.secondary} w-fit`}
              >
                Third-party licenses
              </button>
            </div>
          </SettingsSection>
        </div>
      </div>

      {licences !== undefined && (
        <Modal
          title="Third-party licenses"
          onClose={() => setLicences(undefined)}
          width="max-w-3xl"
        >
          {licences === null ? (
            <p className="text-sm text-muted">
              The list is added when the app is built (npm run build).
            </p>
          ) : (
            <pre className="whitespace-pre-wrap break-words font-mono text-xs leading-5 text-ink-2">
              {licences}
            </pre>
          )}
        </Modal>
      )}

      {/* Save bar stays visible while scrolling */}
      <div className="sticky bottom-0 flex items-center justify-end gap-3 border-t border-line bg-surface/90 px-6 py-3 backdrop-blur lg:px-10">
        {saved && (
          <span
            role="status"
            className="flex items-center gap-1.5 text-sm text-accent"
          >
            <Check size={15} /> Settings saved
          </span>
        )}
        <button onClick={handleSave} className={btn.primary}>
          <Save size={15} />
          Save settings
        </button>
      </div>
    </div>
  );
}

function SettingsSection({
  title,
  description,
  children,
}: {
  title: string;
  description: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="grid gap-x-10 gap-y-4 border-b border-line-soft py-7 first:pt-2 last:border-b-0 md:grid-cols-[220px_minmax(0,1fr)]">
      <div className="flex flex-col gap-1">
        <h2 className="text-[15px] font-semibold">{title}</h2>
        <p className="text-[13px] leading-5 text-muted">{description}</p>
      </div>
      <div className="flex flex-col gap-4">{children}</div>
    </section>
  );
}
