import { TargetCallout } from "@/lib/pins-data";

export interface ExportCarMeta {
  slug?: string;
  name: string;
  subtitle?: string;
  badge?: string;
  engine?: string;
  engineSubtext?: string;
  power?: string;
  redline?: string;
  dryWeight?: string;
  aeroBalance?: string;
  dimensions?: {
    wheelbase: string;
    trackFront: string;
    trackRear: string;
    overallLength: string;
    overallHeight: string;
  };
}

const CSV_HEADERS = [
  "Pos",
  "Part Number",
  "Component",
  "Subsystem",
  "Material",
  "Torque / Spec",
  "Qty",
  "Notes",
] as const;

function slugifyVehicle(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "monocoque-vehicle"
  );
}

function escapeCsvCell(value: string | number | undefined | null): string {
  const str = value === undefined || value === null ? "" : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function triggerDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function parseLengthMm(raw?: string): { mm: number; isEstimated: boolean } {
  if (!raw) return { mm: 4500, isEstimated: true };
  const match = raw.replace(/,/g, "").match(/(\d+(?:\.\d+)?)/);
  if (!match) return { mm: 4500, isEstimated: true };
  const value = Number.parseFloat(match[1]);
  if (!Number.isFinite(value) || value <= 0) return { mm: 4500, isEstimated: true };
  return { mm: value, isEstimated: false };
}

export function exportBomCsv(carInfo: ExportCarMeta, parts: TargetCallout[]): void {
  const slug = carInfo.slug || slugifyVehicle(carInfo.name);
  const rows = parts.map((part) => [
    part.num,
    part.part_number,
    part.name,
    part.subsystem,
    part.substrate || part.material,
    part.torqueSpec || part.spec,
    part.qty ?? 1,
    part.plainExplainer || part.rationale,
  ]);

  const csvLines = [
    CSV_HEADERS.map(escapeCsvCell).join(","),
    ...rows.map((row) => row.map(escapeCsvCell).join(",")),
  ];

  // CRLF line endings per RFC 4180
  triggerDownload(`${slug}-bom.csv`, csvLines.join("\r\n"), "text/csv;charset=utf-8");
}

export function exportDossierJson(carInfo: ExportCarMeta, parts: TargetCallout[]): void {
  const slug = carInfo.slug || slugifyVehicle(carInfo.name);
  const payload = {
    schema: "monocoque.dossier.v1",
    exportedAt: new Date().toISOString(),
    vehicle: {
      slug,
      name: carInfo.name,
      subtitle: carInfo.subtitle,
      badge: carInfo.badge,
      engine: carInfo.engine,
      engineSubtext: carInfo.engineSubtext,
      power: carInfo.power,
      redline: carInfo.redline,
      dryWeight: carInfo.dryWeight,
      aeroBalance: carInfo.aeroBalance,
    },
    dimensions: carInfo.dimensions || null,
    componentCount: parts.length,
    components: parts,
  };

  triggerDownload(
    `${slug}-dossier.json`,
    JSON.stringify(payload, null, 2),
    "application/json;charset=utf-8"
  );
}

export function formatDossierMarkdown(carInfo: ExportCarMeta, parts: TargetCallout[]): string {
  const lines: string[] = [
    `# MONOCOQUE Engineering Dossier — ${carInfo.name}`,
    "",
  ];

  if (carInfo.subtitle) {
    lines.push(`**Spec:** ${carInfo.subtitle}`);
  }
  if (carInfo.badge) {
    lines.push(`**Homologation:** ${carInfo.badge}`);
  }
  lines.push("");

  lines.push("## Powertrain & Telemetry");
  lines.push("");
  if (carInfo.engine) lines.push(`- **Engine:** ${carInfo.engine}`);
  if (carInfo.power) lines.push(`- **Output:** ${carInfo.power}`);
  if (carInfo.redline) lines.push(`- **Redline:** ${carInfo.redline}`);
  if (carInfo.dryWeight) lines.push(`- **Weight:** ${carInfo.dryWeight}`);
  if (carInfo.aeroBalance) lines.push(`- **Downforce / Aero:** ${carInfo.aeroBalance}`);
  lines.push("");

  if (carInfo.dimensions) {
    lines.push("## Dimensions");
    lines.push("");
    lines.push(`- **Wheelbase:** ${carInfo.dimensions.wheelbase}`);
    lines.push(`- **Overall Length:** ${carInfo.dimensions.overallLength}`);
    lines.push(`- **Overall Height:** ${carInfo.dimensions.overallHeight}`);
    lines.push(`- **Track (F / R):** ${carInfo.dimensions.trackFront} / ${carInfo.dimensions.trackRear}`);
    lines.push("");
  }

  lines.push(`## Bill of Materials (${parts.length} Components)`);
  lines.push("");
  lines.push("| Pos | Part Number | Component | Subsystem | Material | Torque / Spec | Qty |");
  lines.push("| --- | --- | --- | --- | --- | --- | ---: |");

  for (const part of parts) {
    const clean = (v: string | number | undefined) =>
      String(v ?? "").replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
    lines.push(
      `| ${clean(part.num)} | \`${clean(part.part_number)}\` | ${clean(part.name)} | ${clean(part.subsystem)} | ${clean(part.substrate || part.material)} | ${clean(part.torqueSpec || part.spec)} | ${part.qty ?? 1} |`
    );
  }

  lines.push("");
  lines.push("_Generated by MONOCOQUE Automotive Anatomy & CAD Terminal (ISO 7200 Ref)._");

  return lines.join("\n");
}
