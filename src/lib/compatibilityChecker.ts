import { Product } from '../types/smarthome';

export interface ResolvedDependency {
  reference: string;
  requiredByProductName: string;
  status: 'included' | 'available_in_pool' | 'missing';
  matchedAccessory?: Product;
  note: string;
}

export interface PairwiseCompatibility {
  productAId: string;
  productBId: string;
  productAName: string;
  productBName: string;
  status: 'compatible' | 'compatible_with_hub' | 'ecosystem_conflict';
  sharedEcosystems: string[];
  detail: string;
}

export interface SetupCompatibilityReport {
  overallStatus:
    | 'Fully Compatible'
    | 'Compatible with Required Accessories'
    | 'Ecosystem Conflict Detected'
    | 'Select at least 2 products';
  compatibilityScore: number;
  sharedEcosystems: string[];
  ecosystemConflicts: {
    productName: string;
    supportedEcosystems: string[];
    reason: string;
  }[];
  dependencies: ResolvedDependency[];
  pairwiseMatrix: PairwiseCompatibility[];
  installationAdvisories: {
    productName: string;
    requirement?: string;
    limitation?: string;
  }[];
}

export function checkSetupCompatibility(
  selectedProducts: Product[],
  fullPool: Product[],
  targetEcosystem?: string
): SetupCompatibilityReport {
  if (selectedProducts.length < 2) {
    return {
      overallStatus: 'Select at least 2 products',
      compatibilityScore: 0,
      sharedEcosystems: [],
      ecosystemConflicts: [],
      dependencies: [],
      pairwiseMatrix: [],
      installationAdvisories: [],
    };
  }

  const selectedIds = new Set(selectedProducts.map((p) => p.id));
  const selectedSkus = new Set(selectedProducts.map((p) => p.sku.toLowerCase()));

  const poolById = new Map<string, Product>();
  const poolBySku = new Map<string, Product>();
  for (const p of fullPool) {
    poolById.set(p.id, p);
    poolBySku.set(p.sku.toLowerCase(), p);
  }

  // 1. Shared Ecosystems across all selected items
  const ecosystemCounts = new Map<string, number>();
  for (const p of selectedProducts) {
    for (const eco of p.compatibleEcosystems) {
      ecosystemCounts.set(eco, (ecosystemCounts.get(eco) || 0) + 1);
    }
  }

  const sharedEcosystems = Array.from(ecosystemCounts.entries())
    .filter(([, count]) => count === selectedProducts.length)
    .map(([eco]) => eco);

  // Determine reference ecosystem for conflict reporting
  const referenceEco =
    targetEcosystem && targetEcosystem !== 'No preference'
      ? targetEcosystem
      : sharedEcosystems[0] ||
        Array.from(ecosystemCounts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] ||
        '';

  const ecosystemConflicts: SetupCompatibilityReport['ecosystemConflicts'] = [];
  if (referenceEco) {
    for (const p of selectedProducts) {
      if (!p.compatibleEcosystems.includes(referenceEco)) {
        ecosystemConflicts.push({
          productName: p.name,
          supportedEcosystems: p.compatibleEcosystems,
          reason: `Does not list "${referenceEco}" in compatible ecosystems (supports: ${p.compatibleEcosystems.join(', ')}).`,
        });
      }
    }
  }

  // 2. Resolve required accessories / hubs / PoE switches
  const dependencies: ResolvedDependency[] = [];
  for (const p of selectedProducts) {
    for (const ref of p.requiredAccessoryIds || []) {
      const resolved = poolById.get(ref) || poolBySku.get(ref.toLowerCase());
      const isIncluded =
        selectedIds.has(ref) ||
        selectedSkus.has(ref.toLowerCase()) ||
        (resolved ? selectedIds.has(resolved.id) : false);

      if (isIncluded) {
        dependencies.push({
          reference: ref,
          requiredByProductName: p.name,
          status: 'included',
          matchedAccessory: resolved,
          note: `${resolved?.name || ref} is already included in your selected setup.`,
        });
      } else if (resolved) {
        dependencies.push({
          reference: ref,
          requiredByProductName: p.name,
          status: 'available_in_pool',
          matchedAccessory: resolved,
          note:
            p.requiredAccessoryNotes ||
            `Requires ${resolved.name} (${resolved.sku}) which is available in your catalogue/sheet.`,
        });
      } else {
        dependencies.push({
          reference: ref,
          requiredByProductName: p.name,
          status: 'missing',
          note: `Requires "${ref}", which was not found in the active catalogue or uploaded XLSX list.`,
        });
      }
    }
  }

  // 3. Pairwise Compatibility Matrix
  const pairwiseMatrix: PairwiseCompatibility[] = [];
  for (let i = 0; i < selectedProducts.length; i++) {
    for (let j = i + 1; j < selectedProducts.length; j++) {
      const a = selectedProducts[i];
      const b = selectedProducts[j];
      const common = a.compatibleEcosystems.filter((eco) =>
        b.compatibleEcosystems.includes(eco)
      );

      const hasUnmetHub =
        (a.requiredAccessoryIds.length > 0 &&
          !a.requiredAccessoryIds.some(
            (r) => selectedIds.has(r) || selectedSkus.has(r.toLowerCase())
          )) ||
        (b.requiredAccessoryIds.length > 0 &&
          !b.requiredAccessoryIds.some(
            (r) => selectedIds.has(r) || selectedSkus.has(r.toLowerCase())
          ));

      if (common.length === 0) {
        pairwiseMatrix.push({
          productAId: a.id,
          productBId: b.id,
          productAName: a.name,
          productBName: b.name,
          status: 'ecosystem_conflict',
          sharedEcosystems: [],
          detail: `No shared ecosystem between ${a.brand} (${a.compatibleEcosystems.join('/')}) and ${b.brand} (${b.compatibleEcosystems.join('/')}).`,
        });
      } else if (hasUnmetHub) {
        pairwiseMatrix.push({
          productAId: a.id,
          productBId: b.id,
          productAName: a.name,
          productBName: b.name,
          status: 'compatible_with_hub',
          sharedEcosystems: common,
          detail: `Share ${common.join(', ')}, but requires hub/accessory to bridge protocols.`,
        });
      } else {
        pairwiseMatrix.push({
          productAId: a.id,
          productBId: b.id,
          productAName: a.name,
          productBName: b.name,
          status: 'compatible',
          sharedEcosystems: common,
          detail: `Directly compatible via ${common.join(', ')}.`,
        });
      }
    }
  }

  // 4. Installation & Limitation Advisories
  const installationAdvisories = selectedProducts
    .filter((p) => p.installationRequirements || p.compatibilityLimitations)
    .map((p) => ({
      productName: p.name,
      requirement: p.installationRequirements || undefined,
      limitation: p.compatibilityLimitations || undefined,
    }));

  // 5. Overall verdict & deterministic score
  const missingOrUnincludedDeps = dependencies.filter((d) => d.status !== 'included');
  const compatiblePairsCount = pairwiseMatrix.filter(
    (m) => m.status !== 'ecosystem_conflict'
  ).length;
  const pairRatio =
    pairwiseMatrix.length > 0 ? compatiblePairsCount / pairwiseMatrix.length : 1;

  const ecoRatio =
    targetEcosystem && targetEcosystem !== 'No preference'
      ? (selectedProducts.length - ecosystemConflicts.length) / selectedProducts.length
      : sharedEcosystems.length > 0
      ? 1
      : pairRatio;

  const depPenalty = Math.min(30, missingOrUnincludedDeps.length * 10);
  const compatibilityScore = Math.max(
    0,
    Math.min(100, Math.round(ecoRatio * 55 + pairRatio * 45 - depPenalty))
  );

  let overallStatus: SetupCompatibilityReport['overallStatus'] = 'Fully Compatible';
  if (ecosystemConflicts.length > 0 || sharedEcosystems.length === 0) {
    overallStatus = 'Ecosystem Conflict Detected';
  } else if (missingOrUnincludedDeps.length > 0) {
    overallStatus = 'Compatible with Required Accessories';
  }

  return {
    overallStatus,
    compatibilityScore,
    sharedEcosystems,
    ecosystemConflicts,
    dependencies,
    pairwiseMatrix,
    installationAdvisories,
  };
}
