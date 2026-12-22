import { TargetCallout } from "@/lib/pins-data";

export type MaterialFilterId =
  | "all"
  | "carbon"
  | "titanium"
  | "alu_mag"
  | "steel_alloy"
  | "fastener";

export interface MaterialFilterChip {
  id: MaterialFilterId;
  label: string;
}

export const MATERIAL_FILTER_CHIPS: MaterialFilterChip[] = [
  { id: "all", label: "ALL" },
  { id: "carbon", label: "CARBON / COMPOSITE" },
  { id: "titanium", label: "TITANIUM" },
  { id: "alu_mag", label: "ALUMINUM / MAGNESIUM" },
  { id: "steel_alloy", label: "STEEL / IRON / ALLOY" },
  { id: "fastener", label: "FASTENER / TORQUE" },
];

const CARBON_REGEX =
  /\b(?:carbon|cfrp|kevlar|aramid|nomex|honeycomb|pre-?preg|composite)\b/i;
const TITANIUM_REGEX = /\b(?:titanium|ti-?6al-?4v|ti)\b/i;
const ALU_MAG_REGEX =
  /\b(?:aluminum|aluminium|magnesium|az31\w*|alsi\w*|6061(?:-t6)?|7075(?:-t6)?)\b|\b(?:al|mg)-(?:mg|si|h24)\b/i;
const STEEL_ALLOY_REGEX =
  /\b(?:steel|boron|crmo\w*|25crmo4|42crmo4|inconel|cast[\s-]iron|iron|nickel|copper|dacromet|gjl-?250|chromoly|stainless|silumin)\b/i;
const NM_REGEX = /\b(\d+(?:\.\d+)?)\s*nm\b/i;
const THREAD_REGEX = /\bM(5|6|8|10|12|14|16|20|24)(?:\s*[x×]\s*(\d+(?:\.\d+)?))?\b/i;

const COARSE_PITCH_BY_DIAMETER: Record<number, string> = {
  5: "M5x0.8",
  6: "M6x1.0",
  8: "M8x1.25",
  10: "M10x1.5",
  12: "M12x1.75",
  14: "M14x1.5",
  16: "M16x2.0",
  20: "M20x2.5",
  24: "M24x3.0",
};

const SUPPORTED_THREADS = new Set([
  "M5x0.8",
  "M6x1.0",
  "M8x1.25",
  "M8x1.0",
  "M10x1.5",
  "M10x1.25",
  "M12x1.75",
  "M12x1.5",
  "M14x1.5",
  "M16x2.0",
  "M16x1.5",
  "M20x2.5",
  "M24x3.0",
]);

function collectSearchText(part: TargetCallout): string {
  const layerMaterials = (part.layers || []).map((l) => l.material || "").join(" ");
  return [
    part.material,
    part.substrate,
    part.torqueSpec,
    part.spec,
    part.rationale,
    part.plainExplainer,
    layerMaterials,
  ]
    .filter(Boolean)
    .join(" ");
}

export function matchesMaterialFilter(
  part: TargetCallout,
  filterId: MaterialFilterId
): boolean {
  if (filterId === "all") return true;

  const text = collectSearchText(part);
  switch (filterId) {
    case "carbon":
      return CARBON_REGEX.test(text);
    case "titanium":
      return TITANIUM_REGEX.test(text);
    case "alu_mag":
      return ALU_MAG_REGEX.test(text);
    case "steel_alloy":
      return STEEL_ALLOY_REGEX.test(text);
    case "fastener": {
      const specText = [part.torqueSpec, part.spec, part.name].filter(Boolean).join(" ");
      return NM_REGEX.test(specText) || THREAD_REGEX.test(specText);
    }
    default:
      return true;
  }
}

export interface ParsedFastenerSpec {
  threadId: string | null;
  torqueNm: number | null;
  gradeId: "8.8" | "10.9" | "12.9" | "ti64" | null;
}

export function extractFastenerSpec(part: TargetCallout): ParsedFastenerSpec {
  const specText = [part.torqueSpec, part.spec, part.name, part.material]
    .filter(Boolean)
    .join(" ");

  let threadId: string | null = null;
  const threadMatch = specText.match(THREAD_REGEX);
  if (threadMatch) {
    const d = Number.parseInt(threadMatch[1], 10);
    const pitch = threadMatch[2];
    if (pitch) {
      const candidate = `M${d}x${pitch}`;
      if (SUPPORTED_THREADS.has(candidate)) {
        threadId = candidate;
      } else {
        threadId = COARSE_PITCH_BY_DIAMETER[d] || null;
      }
    } else {
      threadId = COARSE_PITCH_BY_DIAMETER[d] || null;
    }
  }

  let torqueNm: number | null = null;
  const nmMatch = [part.torqueSpec, part.spec]
    .filter(Boolean)
    .join(" ")
    .match(NM_REGEX);
  if (nmMatch) {
    const parsed = Number.parseFloat(nmMatch[1]);
    if (Number.isFinite(parsed) && parsed > 0) {
      torqueNm = parsed;
    }
  }

  let gradeId: ParsedFastenerSpec["gradeId"] = null;
  if (/\b12\.9\b/.test(specText)) {
    gradeId = "12.9";
  } else if (/\b10\.9\b/.test(specText)) {
    gradeId = "10.9";
  } else if (/\b8\.8\b/.test(specText)) {
    gradeId = "8.8";
  } else if (/ti-?6al-?4v|grade\s*5\s*ti|titanium/i.test(specText)) {
    gradeId = "ti64";
  }

  return { threadId, torqueNm, gradeId };
}
