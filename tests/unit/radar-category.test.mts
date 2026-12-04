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
  ["Server, Full-Time", "Other"],
  ["Chef de Partie", "Other"],
];

test("every opening gets exactly one Content Pack §1 category, read from its title", () => {
  for (const [title, want] of cases) assert.equal(categoryOf(title), want, title);
});

test("the category is always one of the §1 list", () => {
  for (const [title] of cases) assert.ok((CATEGORIES as readonly string[]).includes(categoryOf(title)), title);
  assert.equal(categoryOf(""), "Other");
  assert.ok((CATEGORIES as readonly string[]).includes("Other"));
});
