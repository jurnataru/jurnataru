// The invoice prefix of a new installation, e.g. INV-2027-. It is saved when the database is created, so the
// numbering of someone who already sends invoices never changes by itself with the year.
export const defaultInvoicePrefix = (now: Date = new Date()): string =>
  `INV-${now.getFullYear()}-`;
