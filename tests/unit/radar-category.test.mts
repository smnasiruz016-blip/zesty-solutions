// RR-432a · the category tag of a radar opening (src/lib/radar/category.ts): one of the Content Pack §1 categories, from the title.
import { test } from "node:test";
import assert from "node:assert/strict";
import { CATEGORIES } from "../../src/lib/forms-text.ts";
import { categoryOf } from "../../src/lib/radar/category.ts";

const cases: [string, string][] = [
  ["Senior Software Engineer (AI/Infra)", "Tech & IT"],
  ["Data Scientist", "Tech & IT"],
  ["Product Designer", "Tech & IT"],
  ["Account Executive, Mid-Market", "Sales & Business Development"],
  ["Sales Engineer", "Sales & Business Development"],
  ["Business Development Representative", "Sales & Business Development"],
  ["Accountant-ERP", "Finance & Admin"],
  ["Accounts Payable Specialist", "Finance & Admin"],
  ["Corporate Counsel", "Finance & Admin"],
  ["Customer Success Manager", "Customer Support"],
  ["Technical Support Engineer", "Customer Support"],
  ["Senior Tech Talent Partner", "HR & Recruitment"],
  ["Contract Technical Recruiter", "HR & Recruitment"],
  ["Affiliate Marketing Specialist", "Marketing"],
  ["Content Marketing Associate", "Marketing"],
  ["Electrician / Commercial Kitchen Equipment Service Technician", "Engineering & Trades"],
  ["Mechanical Engineer", "Engineering & Trades"],
  ["Podiatrist", "Healthcare"],
  ["Sonographer-Ultrasound", "Healthcare"],
  ["Field Operations Supervisor", "Operations"],
  ["Admin, Last Mile", "Finance & Admin"],
  // RR-434: hotel and restaurant work, store and quick-commerce work, office roles and other languages are no longer "Other"
  ["Server, Full-Time", "Operations"],
  ["Chef de Partie", "Operations"],
  ["Housekeeping Attendant - Part-time", "Operations"],
  ["Picker - Auxiliar de bodega", "Operations"],
  ["Réceptionniste de nuit (H/F/X)", "Customer Support"],
  ["Guest Service Agent - Arabic Speaker", "Customer Support"],
  ["Category Manager", "Sales & Business Development"],
  ["Executivo de Vendas Fortaleza - CE", "Sales & Business Development"],
  ["CEO Assistant", "Finance & Admin"],
  ["Kaufmännischer Sachbearbeiter (w/m/div.)", "Finance & Admin"],
  ["People Business Partner", "HR & Recruitment"],
  ["Técnico de Mantenimiento", "Engineering & Trades"],
  ["Senior Game Artist", "Tech & IT"],
  ["Softwareentwicklerin Embedded Systeme", "Tech & IT"],
  ["User Acquisition Specialist", "Marketing"],
  ["Intern", "Other"], // no department in the title: it stays "Other"
];

test("RR-434: a title the RR-432a rules already placed keeps its category (the new words only shrink \"Other\")", async () => {
  const { categoryOfBefore } = await import("../../scripts/owner/category-before-rr434.mts");
  const titles = ["Senior Product Manager (Licensing & Billing)", "Customer Quality Engineer", "Senior AI Solution Developer - CRM", "Customer Marketing Manager", "Pricing Analyst", "Front Office Manager", "Talent Brand Manager", "Logistics Operator"];
  for (const t of titles) { const before = categoryOfBefore(t); if (before !== "Other") assert.equal(categoryOf(t), before, t); }
});

test("every opening gets exactly one Content Pack §1 category, read from its title", () => {
  for (const [title, want] of cases) assert.equal(categoryOf(title), want, title);
});

test("the category is always one of the §1 list", () => {
  for (const [title] of cases) assert.ok((CATEGORIES as readonly string[]).includes(categoryOf(title)), title);
  assert.equal(categoryOf(""), "Other");
  assert.ok((CATEGORIES as readonly string[]).includes("Other"));
});
