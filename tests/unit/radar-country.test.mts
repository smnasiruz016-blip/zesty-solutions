// RR-432a · one country name per opening for the radar's counts (src/lib/radar/country-name.ts).
import { test } from "node:test";
import assert from "node:assert/strict";
import { countryName, openingCountry } from "../../src/lib/radar/country-name.ts";

test("radar country: codes and spellings become one English name", () => {
  assert.equal(countryName("us"), "United States");
  assert.equal(countryName("USA"), "United States");
  assert.equal(countryName("GB"), "United Kingdom");
  assert.equal(countryName("ae"), "United Arab Emirates");
  assert.equal(countryName("MY"), "Malaysia");
  assert.equal(countryName("Germany"), "Germany");
  assert.equal(countryName(""), "");
});

test("radar country: board country, else a location part that IS a country, else remote, else the company's", () => {
  const o = { country: null, location: null, remote: false, companyCountry: "Pakistan" };
  assert.equal(openingCountry({ ...o, country: "de" }), "Germany");
  assert.equal(openingCountry({ ...o, location: "Berlin, Germany" }), "Germany");
  assert.equal(openingCountry({ ...o, location: "Hybrid" }), "Pakistan");
  assert.equal(openingCountry({ ...o, location: "Austin, TX" }), "Pakistan");
  assert.equal(openingCountry({ ...o, location: "Anywhere", remote: true }), "Remote");
  assert.equal(openingCountry({ ...o, location: "Home based - EMEA", remote: true }), "Remote");
});

test("RR-434: one name per country, several countries or a region with no single country = Multiple countries", async () => {
  const { MULTIPLE } = await import("../../src/lib/radar/country-name.ts");
  const o = { country: null, location: null, remote: false, companyCountry: "United States" };
  assert.equal(countryName("Hong Kong SAR China"), "Hong Kong");
  assert.equal(countryName("hk"), "Hong Kong");
  assert.equal(countryName("Myanmar (Burma)"), "Myanmar");
  assert.equal(countryName("Deutschland"), "Germany");
  assert.equal(countryName("US | EU"), MULTIPLE);
  assert.equal(countryName("European Union"), MULTIPLE);
  assert.equal(openingCountry({ ...o, country: "US | EU" }), MULTIPLE);
  assert.equal(openingCountry({ ...o, country: "European Union" }), MULTIPLE);
  assert.equal(openingCountry({ ...o, location: "Hong Kong, Hong Kong SAR; Singapore, Singapore" }), MULTIPLE);
  assert.equal(openingCountry({ ...o, location: "Amsterdam, The Netherlands; Dublin, Ireland" }), MULTIPLE);
  assert.equal(openingCountry({ ...o, location: "APAC" }), MULTIPLE);
  assert.equal(openingCountry({ ...o, location: "Cork, Ireland; Dublin, Ireland" }), "Ireland"); // one clear country
  assert.equal(openingCountry({ ...o, location: "Sao Paulo / SP / Brazil" }), "Brazil");
  assert.equal(openingCountry({ ...o, location: "San Francisco, CA; New York, NY" }), "United States"); // CA is California
  assert.equal(openingCountry({ ...o, location: "Home based - EMEA" }), "Remote");
});
