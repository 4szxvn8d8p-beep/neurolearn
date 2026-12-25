#!/usr/bin/env node
/**
 * Creates the US example worksheet fixtures/Map-Scale.pdf (inches, feet, miles) with
 * the Playwright browser. Only needed when the worksheet text changes.
 *   node scripts/make-map-scale-pdf.mjs
 */
import path from "node:path";
import { chromium } from "@playwright/test";

const maps = [
  { no: "01", name: "Trail Map", ratio: "24,000", per: "2,000 feet", unit: "feet", ticks: ["0", "2,000", "4,000", "6,000", "8,000"], sum: "4 × 2,000 feet = 8,000 feet", back: "Divide the distance in feet by 2,000 to get inches on the map. For 4,000 feet, the result is two inches." },
  { no: "02", name: "Overview Map", ratio: "126,720", per: "2 miles", unit: "miles", ticks: ["0", "2", "4", "6", "8"], sum: "4 × 2 miles = 8 miles", back: "Divide the distance in miles by 2 to get inches on the map. For 4 miles, the result is two inches." },
];
const html = `<!doctype html><html lang="en-US"><meta charset="utf-8"><title>Map Scale Worksheet</title><style>
@page{size:Letter;margin:0.9in} body{font:13pt/1.5 Arial,Helvetica,sans-serif;color:#132e43;margin:0}
section{break-after:page} section:last-child{break-after:auto} .top{font-size:9pt;color:#4d6475} h1{font-size:28pt;margin:.15in 0 .05in} h2{font-size:16pt;margin:.35in 0 .05in}
.scale{font-size:18pt;font-weight:700;margin:0 0 .2in} p{margin:.08in 0} .bar{display:flex;margin:.25in 0 .05in;width:6in} .bar i{height:.28in;flex:1;background:#1f7a68} .bar i:nth-child(even){background:#cfe8e1}
.ticks{display:flex;justify-content:space-between;width:6.3in;font-size:10pt} .small{font-size:9.5pt;color:#4d6475}</style>
${maps.map((m) => `<section><p class="top">NEUROLEARN / GEOGRAPHY ${m.no}</p><h1>${m.name}</h1><p class="scale">Scale 1 : ${m.ratio}</p>
<p>1 inch on the map = ${m.ratio} inches in real life</p><p>One inch on the map equals ${m.per} in real life.</p><p>For four inches, calculate ${m.sum}.</p>
<div class="bar"><i></i><i></i><i></i><i></i></div><div class="ticks">${m.ticks.map((t) => `<span>${t}</span>`).join(" ")}</div><p class="small">Distance in ${m.unit}. Diagram of four map segments of 1 inch each, not to scale.</p>
<h2>How to calculate back</h2><p>${m.back}</p><p class="small">Practice worksheet with fictitious distances, made for the demo.</p></section>`).join("")}</html>`;

const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent(html);
const out = path.resolve("../fixtures/Map-Scale.pdf");
await page.pdf({ path: out, preferCSSPageSize: true, printBackground: true });
await browser.close();
console.log(`created ${out}`);
