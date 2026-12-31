// Invented data for the screenshots: a freelance designer, four clients and three weeks of work. Every name,
// address and number is made up.

// The interface's clock during the screenshots: Wednesday 18 November 2026, mid-afternoon.
export const NOW = new Date(2026, 10, 18, 15, 42, 0);

export const SETTINGS = {
  freelancer_name: "Mara Ellison",
  company_name: "Ellison Studio",
  vat_number: "GB 000 1234 56",
  address: "4 Ropewalk Yard\nKendal LA9 4XX",
  default_currency: "GBP",
  invoice_prefix: "INV-2026-",
  invoice_counter: "13",
  tax_enabled: "1",
  tax_label: "VAT",
  tax_rate: "20",
};

export const PROJECTS = [
  {
    name: "Brand refresh",
    client_name: "Harbour & Pine Coffee",
    client_details:
      "Harbour & Pine Coffee Ltd\nUnit 2, Wharf Street\nWhitehaven CA28 7XX",
    hourly_rate: 55,
    currency: "GBP",
    color: "#10B981",
  },
  {
    name: "Website rebuild",
    client_name: "Northfield Physio",
    client_details:
      "Northfield Physio Ltd\nFAO Priya Shah\n18 Northfield Road\nLancaster LA1 3XX",
    hourly_rate: 60,
    currency: "GBP",
    color: "#3B82F6",
  },
  {
    name: "Monthly retainer",
    client_name: "Calder Books",
    client_details:
      "Calder Books\nThe Old Mill, Calder Lane\nCockermouth CA13 0XX",
    hourly_rate: 45,
    currency: "GBP",
    color: "#F59E0B",
  },
  {
    name: "Workshop materials",
    client_name: "Lowther Arts Trust",
    client_details: "Lowther Arts Trust\n12 Castle Green\nPenrith CA11 7XX",
    hourly_rate: 40,
    currency: "GBP",
    color: "#8B5CF6",
  },
];

// [day of November, project index, start "HH:MM", minutes, notes, added by hand instead of with the timer]
export const SESSIONS = [
  [2, 0, "09:10", 150, "Moodboards and type pairings"],
  [2, 2, "13:30", 95, "Newsletter layout"],
  [3, 1, "09:00", 210, "Sitemap and wireframes"],
  [3, 1, "14:00", 120, "Wireframes, booking flow"],
  [4, 0, "09:30", 180, "Logo concepts, round one"],
  [4, 3, "14:15", 75, "Workshop outline"],
  [5, 1, "08:45", 240, "Homepage design"],
  [5, 2, "14:30", 60, "Catalogue covers"],
  [6, 0, "10:00", 125, "Client call and revisions"],
  [6, 3, "13:45", 110, "Worksheets, first draft", true],
  [9, 1, "09:00", 195, "Service pages"],
  [9, 0, "13:30", 140, "Logo refinements"],
  [10, 2, "09:15", 85, "Social media templates", true],
  [10, 1, "11:00", 165, "Front-end build"],
  [11, 0, "09:00", 230, "Colour palette and packaging"],
  [11, 3, "14:30", 90, "Slides for session one"],
  [12, 1, "08:30", 260, "Front-end build, booking flow"],
  [12, 2, "14:00", 70, "Author event poster"],
  [13, 0, "09:45", 160, "Brand guidelines document"],
  [13, 1, "13:30", 115, "Accessibility review"],
  [16, 1, "09:00", 225, "Content entry and testing"],
  [16, 3, "14:15", 100, "Printed handouts", true],
  [17, 0, "09:30", 190, "Signage mock-ups"],
  [17, 2, "13:45", 80, "Newsletter layout"],
  [17, 1, "15:30", 95, "Launch checklist"],
  [18, 1, "09:00", 150, "Fixes after client review"],
  [18, 2, "11:45", 55, "Window display artwork", true],
];

// The project whose timer is running in the Dashboard screenshot, and since when.
export const RUNNING = {
  project: 0,
  since: new Date(2026, 10, 18, 14, 25, 30),
};
