import {
  ConnectivityPreference,
  GlobalSettings,
  InstallationType,
  MatchedProductEntry,
  MatchingResult,
  Product,
  RequiredAccessoryEntry,
  RoomSelection,
  SmartEcosystem,
  UnmatchedRequirementEntry,
} from '../types/smarthome';

export interface MatchingInput {
  totalRooms: number;
  floors: number;
  selectedRooms: string[];
  roomSelections: RoomSelection[];
  requestedAutomations: string[];
  preferredEcosystem: SmartEcosystem;
  connectivityPreference: ConnectivityPreference;
  installationType: InstallationType;
  budgetMin: number;
  budgetMax: number;
}

export const DEFAULT_SETTINGS: GlobalSettings = {
  companyName: 'SmartHome Desk',
  companyEmail: 'quotes@smarthomedesk.com',
  companyPhone: '+91 98000 00000',
  companyAddress: 'Suite 402, Tech Park Plaza',
  currencySymbol: '₹',
  currencyCode: 'INR',
  installationFeeType: 'percentage',
  installationFeeValue: 10,
  defaultTaxRate: 18,
  quotationValidityDays: 14,
  quotationTerms:
    '1. Quotation covers hardware and commissioning listed above.\n2. Civil or concealed conduit work is excluded unless specified.\n3. Standard manufacturer warranty applies per brand terms.\n4. Installation timeline is 5-10 business days post confirmation.',
};

const WIRED_PROTOCOLS = new Set(['PoE / Wired Ethernet', 'RS-485 / KNX Wired']);
const WIRELESS_PROTOCOLS = new Set([
  'Wi-Fi',
  'Zigbee',
  'Thread',
  'Matter over Thread',
  'Matter over Wi-Fi',
  'Z-Wave',
  'Bluetooth',
  'IR / RF',
]);

const WHOLE_HOME_FEATURES = new Set([
  'Smart locks',
  'Video doorbells',
  'Centralised home automation',
  'Energy monitoring',
  'Home theatre automation',
]);

function isEcosystemCompatible(product: Product, preferred: SmartEcosystem): boolean {
  if (preferred === 'No preference') return true;
  return product.compatibleEcosystems.includes(preferred);
}

function isConnectivityAligned(
  product: Product,
  preference: ConnectivityPreference
): { aligned: boolean; partial: boolean } {
  if (preference === 'Hybrid / No preference') {
    return { aligned: true, partial: false };
  }
  if (preference === 'Wired') {
    if (WIRED_PROTOCOLS.has(product.connectivityType)) {
      return { aligned: true, partial: false };
    }
    return { aligned: false, partial: true };
  }
  if (WIRELESS_PROTOCOLS.has(product.connectivityType)) {
    return { aligned: true, partial: false };
  }
  return { aligned: false, partial: true };
}

function estimateQuantity(product: Product, input: MatchingInput): number {
  const features = product.supportedFeatures;
  const isWholeHomeItem =
    features.some((f) => WHOLE_HOME_FEATURES.has(f)) ||
    product.category === 'Networking' ||
    product.category === 'Intercom' ||
    product.category === 'Services';

  if (isWholeHomeItem) {
    if (product.category === 'Networking' && input.floors > 1) {
      return Math.min(input.floors, 4);
    }
    return 1;
  }

  // Count how many selected rooms specifically requested a feature supported by this product
  let matchingRoomsCount = 0;
  for (const rs of input.roomSelections) {
    if (rs.room === 'Entire home') {
      matchingRoomsCount += Math.max(1, input.totalRooms);
      continue;
    }
    const roomMatchesProductRoom =
      product.suitableRooms.includes('Entire home') ||
      product.suitableRooms.includes(rs.room) ||
      product.suitableRooms.length === 0;
    const roomRequestsFeature = rs.automations.some((req) => features.includes(req));
    if (roomMatchesProductRoom && roomRequestsFeature) {
      matchingRoomsCount += 1;
    }
  }

  if (matchingRoomsCount > 0) {
    return Math.min(matchingRoomsCount, 25);
  }

  return Math.max(1, Math.min(input.selectedRooms.length, 4));
}

export function calculateInstallationCharge(
  hardwareSubtotal: number,
  totalRooms: number,
  settings: GlobalSettings
): number {
  if (hardwareSubtotal <= 0) return 0;
  if (settings.installationFeeType === 'flat') {
    return Math.round(settings.installationFeeValue);
  }
  if (settings.installationFeeType === 'per_room') {
    return Math.round(settings.installationFeeValue * Math.max(1, totalRooms));
  }
  return Math.round((hardwareSubtotal * settings.installationFeeValue) / 100);
}

export function runProductMatchingEngine(
  catalogue: Product[],
  input: MatchingInput,
  settings: GlobalSettings = DEFAULT_SETTINGS
): MatchingResult {
  const activeProducts = catalogue.filter((p) => p.status === 'active');

  if (activeProducts.length === 0) {
    return {
      bestMatches: [],
      additionalAccessories: [],
      alternativeProducts: [],
      unmatchedRequirements: input.requestedAutomations.map((requirement) => ({
        requirement,
        reason: 'No matching product currently available in our catalogue.',
      })),
      missingAccessoryWarnings: [],
      hardwareSubtotal: 0,
      accessoriesSubtotal: 0,
      installationCharge: 0,
      taxRate: settings.defaultTaxRate,
      taxAmount: 0,
      estimatedFinalTotal: 0,
      withinBudget: true,
      catalogueIsEmpty: true,
    };
  }

  const productById = new Map<string, Product>();
  const productBySku = new Map<string, Product>();
  for (const prod of activeProducts) {
    productById.set(prod.id, prod);
    productBySku.set(prod.sku.toLowerCase(), prod);
  }

  const nonAccessoryProducts = activeProducts.filter((p) => !p.isAccessory);
  const requestedSet = new Set(input.requestedAutomations);

  // Score every non-accessory active product against deterministic database criteria
  const scoredCandidates: MatchedProductEntry[] = [];

  for (const product of nonAccessoryProducts) {
    const matchedFeatures = product.supportedFeatures.filter((f) => requestedSet.has(f));
    if (matchedFeatures.length === 0) {
      continue;
    }

    // Strict ecosystem gate: never claim compatibility unless database explicitly supports it
    const ecosystemOk = isEcosystemCompatible(product, input.preferredEcosystem);
    if (!ecosystemOk) {
      continue;
    }

    // 1. Feature match score (0 - 45 points)
    const featureMatchScore = Math.min(
      45,
      Math.round((matchedFeatures.length / Math.max(1, Math.min(requestedSet.size, 3))) * 45)
    );

    // 2. Ecosystem compatibility score (0 - 25 points)
    const ecosystemScore =
      input.preferredEcosystem === 'No preference'
        ? product.compatibleEcosystems.length >= 2
          ? 25
          : 20
        : 25;

    // 3. Connectivity alignment score (0 - 15 points)
    const conn = isConnectivityAligned(product, input.connectivityPreference);
    const connectivityScore = conn.aligned ? 15 : conn.partial ? 6 : 0;

    // 4. Room suitability score (0 - 10 points)
    const matchedRooms = input.selectedRooms.filter(
      (room) =>
        room === 'Entire home' ||
        product.suitableRooms.includes('Entire home') ||
        product.suitableRooms.includes(room)
    );
    const roomScore =
      input.selectedRooms.length > 0
        ? Math.round((matchedRooms.length / input.selectedRooms.length) * 10)
        : 10;

    // 5. Stock & Budget fit score (0 - 5 points)
    const qty = estimateQuantity(product, input);
    const lineCost = product.price * qty;
    const inStock = product.stockQuantity > 0;
    const withinAllocatedBudget =
      input.budgetMax <= 0 || lineCost <= input.budgetMax * 0.65;
    const stockAndBudgetScore = (inStock ? 3 : 0) + (withinAllocatedBudget ? 2 : 0);

    const compatibilityScore = Math.min(
      100,
      featureMatchScore + ecosystemScore + connectivityScore + roomScore + stockAndBudgetScore
    );

    const warnings: string[] = [];
    if (!inStock) {
      warnings.push('Currently out of stock (lead time required).');
    }
    if (!conn.aligned) {
      warnings.push(
        `Uses ${product.connectivityType}, which differs from your ${input.connectivityPreference} preference.`
      );
    }
    if (
      input.installationType === 'Upgrading an existing home' &&
      product.installationRequirements.toLowerCase().includes('neutral')
    ) {
      warnings.push('Requires neutral wire in existing wall box.');
    }
    if (product.compatibilityLimitations) {
      warnings.push(product.compatibilityLimitations);
    }

    scoredCandidates.push({
      product,
      compatibilityScore,
      recommendedQuantity: qty,
      breakdown: {
        featureMatchScore,
        ecosystemScore,
        connectivityScore,
        roomScore,
        stockAndBudgetScore,
        matchedFeatures,
        matchedRooms,
        warnings,
      },
    });
  }

  // Sort deterministically: highest compatibility score, then in-stock first, then budget-friendly price
  scoredCandidates.sort((a, b) => {
    if (b.compatibilityScore !== a.compatibilityScore) {
      return b.compatibilityScore - a.compatibilityScore;
    }
    const aStock = a.product.stockQuantity > 0 ? 1 : 0;
    const bStock = b.product.stockQuantity > 0 ? 1 : 0;
    if (bStock !== aStock) return bStock - aStock;
    return a.product.price - b.product.price;
  });

  // Pick Best Matches: greedily select the top-scoring product for each requested feature
  const bestMatchMap = new Map<string, MatchedProductEntry>();
  const coveredFeatures = new Set<string>();

  for (const req of input.requestedAutomations) {
    const candidatesForReq = scoredCandidates.filter((c) =>
      c.breakdown.matchedFeatures.includes(req)
    );
    if (candidatesForReq.length === 0) continue;

    // Prefer already-selected multi-feature product if score is close, otherwise top candidate
    const top = candidatesForReq[0];
    if (!bestMatchMap.has(top.product.id)) {
      bestMatchMap.set(top.product.id, top);
    }
    for (const mf of top.breakdown.matchedFeatures) {
      coveredFeatures.add(mf);
    }
  }

  const bestMatches = Array.from(bestMatchMap.values()).sort(
    (a, b) => b.compatibilityScore - a.compatibilityScore
  );

  // Alternative Products: remaining compatible candidates not in Best Matches
  const alternativeProducts = scoredCandidates.filter((c) => !bestMatchMap.has(c.product.id));

  // Unmatched Requirements: requested automations with no compatible product in catalogue
  const unmatchedRequirements: UnmatchedRequirementEntry[] = [];
  for (const req of input.requestedAutomations) {
    if (!coveredFeatures.has(req)) {
      const anyForFeature = nonAccessoryProducts.some((p) =>
        p.supportedFeatures.includes(req)
      );
      unmatchedRequirements.push({
        requirement: req,
        reason: anyForFeature
          ? `No matching product currently available in our catalogue compatible with ${input.preferredEcosystem}.`
          : 'No matching product currently available in our catalogue.',
      });
    }
  }

  // Additional Accessories: resolve requiredAccessoryIds from active catalogue ONLY
  const accessoryMap = new Map<string, RequiredAccessoryEntry>();
  const missingAccessoryWarnings: string[] = [];

  for (const entry of bestMatches) {
    const reqIds = entry.product.requiredAccessoryIds || [];
    for (const accRef of reqIds) {
      const resolved =
        productById.get(accRef) || productBySku.get(accRef.toLowerCase());
      if (!resolved) {
        missingAccessoryWarnings.push(
          `${entry.product.name} requires accessory "${accRef}", which is not currently active in the catalogue.`
        );
        continue;
      }
      // Verify ecosystem compatibility of the accessory if ecosystem is specified
      if (
        input.preferredEcosystem !== 'No preference' &&
        resolved.compatibleEcosystems.length > 0 &&
        !resolved.compatibleEcosystems.includes(input.preferredEcosystem) &&
        !resolved.compatibleEcosystems.includes('Proprietary / Local')
      ) {
        missingAccessoryWarnings.push(
          `Required accessory ${resolved.name} does not list ${input.preferredEcosystem} compatibility.`
        );
      }

      const existing = accessoryMap.get(resolved.id);
      const reason =
        entry.product.requiredAccessoryNotes ||
        `Required by ${entry.product.name} (${entry.product.connectivityType})`;
      if (existing) {
        if (!existing.requiredByProductNames.includes(entry.product.name)) {
          existing.requiredByProductNames.push(entry.product.name);
        }
      } else {
        accessoryMap.set(resolved.id, {
          product: resolved,
          recommendedQuantity: 1,
          reason,
          requiredByProductNames: [entry.product.name],
        });
      }
    }
  }

  const additionalAccessories = Array.from(accessoryMap.values());

  const hardwareSubtotal = bestMatches.reduce(
    (sum, item) => sum + item.product.price * item.recommendedQuantity,
    0
  );
  const accessoriesSubtotal = additionalAccessories.reduce(
    (sum, item) => sum + item.product.price * item.recommendedQuantity,
    0
  );
  const combinedSubtotal = hardwareSubtotal + accessoriesSubtotal;
  const installationCharge = calculateInstallationCharge(
    combinedSubtotal,
    input.totalRooms,
    settings
  );
  const taxAmount = Math.round(
    ((combinedSubtotal + installationCharge) * settings.defaultTaxRate) / 100
  );
  const estimatedFinalTotal = combinedSubtotal + installationCharge + taxAmount;
  const withinBudget =
    input.budgetMax <= 0 || estimatedFinalTotal <= input.budgetMax;

  return {
    bestMatches,
    additionalAccessories,
    alternativeProducts,
    unmatchedRequirements,
    missingAccessoryWarnings,
    hardwareSubtotal,
    accessoriesSubtotal,
    installationCharge,
    taxRate: settings.defaultTaxRate,
    taxAmount,
    estimatedFinalTotal,
    withinBudget,
    catalogueIsEmpty: false,
  };
}
