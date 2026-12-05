import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  Cpu,
  Home,
  Sliders,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  createCustomerEnquiry,
  createQuotation,
  formatCurrency,
  generateSafeId,
} from '../../lib/firestoreService';
import { runProductMatchingEngine } from '../../lib/matchingEngine';
import {
  AUTOMATION_REQUIREMENTS,
  CONNECTIVITY_PREFERENCES,
  ConnectivityPreference,
  Enquiry,
  GlobalSettings,
  INSTALLATION_TYPES,
  InstallationType,
  MatchingResult,
  Product,
  PROPERTY_TYPES,
  PropertyType,
  Quotation,
  ROOM_TYPES,
  RoomSelection,
  RoomType,
  SMART_ECOSYSTEMS,
  SmartEcosystem,
} from '../../types/smarthome';

interface RequirementWizardProps {
  products: Product[];
  settings: GlobalSettings;
  onRequireAuth: () => void;
  onComplete: (enquiry: Enquiry, quotation: Quotation, matchResult: MatchingResult) => void;
}

const STEPS = [
  'Property Details',
  'Room Selection',
  'Automation Needs',
  'Preferences',
  'Review & Submit',
];

export function RequirementWizard({
  products,
  settings,
  onRequireAuth,
  onComplete,
}: RequirementWizardProps) {
  const { user, userProfile, updateCustomerProfile } = useAuth();
  const [step, setStep] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Contact & Property (Step 1)
  const [customerName, setCustomerName] = useState(
    userProfile?.name || user?.displayName || ''
  );
  const [customerEmail, setCustomerEmail] = useState(
    userProfile?.email || user?.email || ''
  );
  const [customerPhone, setCustomerPhone] = useState(userProfile?.phone || '');
  const [propertyType, setPropertyType] = useState<PropertyType>('Apartment');
  const [floors, setFloors] = useState(1);
  const [totalRooms, setTotalRooms] = useState(4);

  // Room Selection (Step 2)
  const [selectedRooms, setSelectedRooms] = useState<RoomType[]>(['Living room', 'Bedroom']);
  const [roomAutomationsMap, setRoomAutomationsMap] = useState<Record<string, string[]>>({
    'Living room': ['Smart lighting', 'Smart switches', 'Smart AC control'],
    Bedroom: ['Smart lighting', 'Smart AC control'],
  });

  // Global Automation Requirements (Step 3)
  const [requestedAutomations, setRequestedAutomations] = useState<string[]>([
    'Smart lighting',
    'Smart switches',
    'Smart AC control',
    'Smart locks',
  ]);
  const [customRequirementText, setCustomRequirementText] = useState('');

  // Preferences (Step 4)
  const [budgetMin, setBudgetMin] = useState(50000);
  const [budgetMax, setBudgetMax] = useState(250000);
  const [preferredEcosystem, setPreferredEcosystem] = useState<SmartEcosystem>('No preference');
  const [connectivityPreference, setConnectivityPreference] =
    useState<ConnectivityPreference>('Wireless');
  const [installationType, setInstallationType] =
    useState<InstallationType>('New installation');
  const [additionalRequirements, setAdditionalRequirements] = useState('');

  const toggleRoom = (room: RoomType) => {
    setSelectedRooms((prev) => {
      if (prev.includes(room)) {
        return prev.length > 1 ? prev.filter((r) => r !== room) : prev;
      }
      return [...prev, room];
    });
  };

  const toggleGlobalAutomation = (req: string) => {
    setRequestedAutomations((prev) =>
      prev.includes(req) ? prev.filter((item) => item !== req) : [...prev, req]
    );
  };

  const toggleRoomAutomation = (room: RoomType, req: string) => {
    setRoomAutomationsMap((prev) => {
      const current = prev[room] || [];
      const updated = current.includes(req)
        ? current.filter((x) => x !== req)
        : [...current, req];
      return { ...prev, [room]: updated };
    });
    // Also ensure it's included in requestedAutomations
    if (!requestedAutomations.includes(req)) {
      setRequestedAutomations((prev) => [...prev, req]);
    }
  };

  const buildRoomSelections = (): RoomSelection[] =>
    selectedRooms.map((room) => ({
      room,
      automations:
        roomAutomationsMap[room] && roomAutomationsMap[room].length > 0
          ? roomAutomationsMap[room]
          : requestedAutomations.slice(0, 5),
    }));

  const validateCurrentStep = (): boolean => {
    setError('');
    if (step === 0) {
      if (user && (!customerName.trim() || !customerEmail.trim())) {
        setError('Please provide your name and email address.');
        return false;
      }
      if (floors < 1 || totalRooms < 1) {
        setError('Number of floors and rooms must be at least 1.');
        return false;
      }
    }
    if (step === 1 && selectedRooms.length === 0) {
      setError('Select at least one room to automate.');
      return false;
    }
    if (step === 2 && requestedAutomations.length === 0) {
      setError('Select at least one automation requirement.');
      return false;
    }
    if (step === 3 && budgetMax < budgetMin) {
      setError('Maximum budget must be greater than or equal to minimum budget.');
      return false;
    }
    return true;
  };

  const handleNext = () => {
    if (validateCurrentStep()) {
      setStep((s) => Math.min(STEPS.length - 1, s + 1));
    }
  };

  const handleSubmit = async () => {
    if (!user) {
      onRequireAuth();
      return;
    }
    if (!validateCurrentStep()) return;

    setSubmitting(true);
    setError('');

    try {
      const effectiveName = (customerName || userProfile?.name || user.displayName || 'Customer').trim();
      const effectiveEmail = (customerEmail || userProfile?.email || user.email || '').trim();
      const effectivePhone = (customerPhone || userProfile?.phone || '').trim();

      if (userProfile && (effectiveName !== userProfile.name || effectivePhone !== userProfile.phone)) {
        await updateCustomerProfile({ name: effectiveName, phone: effectivePhone });
      }

      const roomSelections = buildRoomSelections();
      const combinedNotes = [customRequirementText.trim(), additionalRequirements.trim()]
        .filter(Boolean)
        .join('\n\n')
        .slice(0, 2000);

      const matchResult = runProductMatchingEngine(
        products,
        {
          totalRooms,
          floors,
          selectedRooms,
          roomSelections,
          requestedAutomations,
          preferredEcosystem,
          connectivityPreference,
          installationType,
          budgetMin,
          budgetMax,
        },
        settings
      );

      const enquiryId = generateSafeId('enq');
      const enquiryData: Omit<Enquiry, 'createdAt' | 'updatedAt'> = {
        id: enquiryId,
        customerId: user.uid,
        customerName: effectiveName.slice(0, 100),
        customerEmail: effectiveEmail.slice(0, 150),
        customerPhone: effectivePhone.slice(0, 30),
        propertyType,
        floors,
        totalRooms,
        selectedRooms: [...selectedRooms],
        roomSelections,
        requestedAutomations: [...requestedAutomations],
        budgetMin,
        budgetMax,
        preferredEcosystem,
        connectivityPreference,
        installationType,
        additionalRequirements: combinedNotes,
        matchedBestIds: matchResult.bestMatches.map((m) => m.product.id).slice(0, 50),
        matchedAccessoryIds: matchResult.additionalAccessories
          .map((a) => a.product.id)
          .slice(0, 30),
        matchedAlternativeIds: matchResult.alternativeProducts
          .map((a) => a.product.id)
          .slice(0, 50),
        unmatchedRequirements: matchResult.unmatchedRequirements
          .map((u) => u.requirement)
          .slice(0, 30),
        estimatedTotal: matchResult.estimatedFinalTotal,
        status: 'New',
        adminNotes: '',
      };

      await createCustomerEnquiry(enquiryData);

      const quotationId = generateSafeId('quo');
      const validUntilDate = new Date(
        Date.now() + settings.quotationValidityDays * 24 * 60 * 60 * 1000
      )
        .toISOString()
        .slice(0, 10);

      const quotationData: Omit<Quotation, 'createdAt' | 'updatedAt'> = {
        id: quotationId,
        quotationNumber: `SHD-${Date.now().toString().slice(-6)}`,
        enquiryId,
        customerId: user.uid,
        customerName: effectiveName.slice(0, 100),
        customerEmail: effectiveEmail.slice(0, 150),
        customerPhone: effectivePhone.slice(0, 30),
        items: matchResult.bestMatches.map((m) => ({
          productId: m.product.id,
          name: m.product.name,
          brand: m.product.brand,
          modelNumber: m.product.modelNumber,
          sku: m.product.sku,
          imageUrl: m.product.imageUrl,
          quantity: m.recommendedQuantity,
          unitPrice: m.product.price,
          lineTotal: m.product.price * m.recommendedQuantity,
          categoryType: 'best' as const,
          compatibilityScore: m.compatibilityScore,
        })),
        accessories: matchResult.additionalAccessories.map((a) => ({
          productId: a.product.id,
          name: a.product.name,
          brand: a.product.brand,
          modelNumber: a.product.modelNumber,
          sku: a.product.sku,
          imageUrl: a.product.imageUrl,
          quantity: a.recommendedQuantity,
          unitPrice: a.product.price,
          lineTotal: a.product.price * a.recommendedQuantity,
          reason: a.reason,
        })),
        subtotal: matchResult.hardwareSubtotal + matchResult.accessoriesSubtotal,
        installationCharge: matchResult.installationCharge,
        discountAmount: 0,
        taxRate: matchResult.taxRate,
        taxAmount: matchResult.taxAmount,
        finalTotal: matchResult.estimatedFinalTotal,
        status: 'Draft',
        notes:
          matchResult.unmatchedRequirements.length > 0
            ? `Unmatched items noted for engineer review: ${matchResult.unmatchedRequirements
                .map((u) => u.requirement)
                .join(', ')}`
            : 'Auto-matched from SmartHome Desk catalogue.',
        validUntil: validUntilDate,
      };

      await createQuotation(quotationData);

      onComplete(enquiryData as Enquiry, quotationData as Quotation, matchResult);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to submit your requirement right now.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto">
      {/* Stepper Header */}
      <div className="mb-8">
        <div className="flex items-center justify-between gap-2 overflow-x-auto pb-2">
          {STEPS.map((label, idx) => {
            const active = idx === step;
            const completed = idx < step;
            return (
              <button
                key={label}
                type="button"
                onClick={() => idx <= step && setStep(idx)}
                disabled={idx > step}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-slate-900 text-white'
                    : completed
                    ? 'bg-slate-200/70 text-slate-900 hover:bg-slate-200'
                    : 'text-slate-400 cursor-default'
                }`}
              >
                <span className="tabular-nums font-mono">
                  {completed ? '✓' : `0${idx + 1}`}
                </span>
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6 md:p-8">
        {error && (
          <div className="mb-6 p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
            {error}
          </div>
        )}

        {/* Step 1: Property Details */}
        {step === 0 && (
          <div className="space-y-6">
            <div>
              <h2 className="text-xl font-semibold text-slate-900">Property & Contact Details</h2>
              <p className="text-sm text-slate-500 mt-1">
                Tell us about your property scale so we can calculate device quantities and installation scope.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Full Name
                </label>
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Your name"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Phone Number
                </label>
                <input
                  type="tel"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="+91 98000 00000"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Email Address
                </label>
                <input
                  type="email"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-2">
                Property Type
              </label>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {PROPERTY_TYPES.map((pt) => {
                  const selected = propertyType === pt;
                  return (
                    <button
                      key={pt}
                      type="button"
                      onClick={() => setPropertyType(pt)}
                      className={`p-4 text-left border rounded-lg transition-colors ${
                        selected
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-slate-200 bg-white text-slate-800 hover:border-slate-300'
                      }`}
                    >
                      <Building2 className="w-4 h-4 mb-2 opacity-80" />
                      <div className="text-sm font-medium">{pt}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Number of Floors
                </label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={floors}
                  onChange={(e) => setFloors(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg tabular-nums focus:outline-none focus:border-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Total Rooms in Property
                </label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={totalRooms}
                  onChange={(e) => setTotalRooms(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg tabular-nums focus:outline-none focus:border-slate-900"
                />
              </div>
            </div>
          </div>
        )}

        {/* Step 2: Room Selection */}
        {step === 1 && (
          <div className="space-y-6">
            <div>
              <h2 className="text-xl font-semibold text-slate-900">Select Rooms to Automate</h2>
              <p className="text-sm text-slate-500 mt-1">
                Choose every area you plan to automate, and optionally assign room-specific needs.
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {ROOM_TYPES.map((room) => {
                const selected = selectedRooms.includes(room);
                return (
                  <button
                    key={room}
                    type="button"
                    onClick={() => toggleRoom(room)}
                    className={`flex items-center justify-between px-4 py-3 border rounded-lg text-sm font-medium transition-colors ${
                      selected
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <Home className="w-4 h-4 opacity-75" />
                      {room}
                    </span>
                    {selected && <Check className="w-4 h-4" />}
                  </button>
                );
              })}
            </div>

            <div className="pt-4 border-t border-slate-200 space-y-4">
              <div className="text-sm font-medium text-slate-900">
                Room-by-Room Automation Mapping
              </div>
              <div className="space-y-4">
                {selectedRooms.map((room) => (
                  <div key={room} className="py-3 border-b border-slate-100 last:border-b-0">
                    <div className="text-xs font-semibold text-slate-800 mb-2">{room}</div>
                    <div className="flex flex-wrap gap-2">
                      {AUTOMATION_REQUIREMENTS.slice(0, 14).map((req) => {
                        const active = (roomAutomationsMap[room] || []).includes(req);
                        return (
                          <button
                            key={req}
                            type="button"
                            onClick={() => toggleRoomAutomation(room, req)}
                            className={`px-2.5 py-1.5 text-xs rounded-md border transition-colors ${
                              active
                                ? 'bg-slate-900 text-white border-slate-900'
                                : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                            }`}
                          >
                            {req}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Step 3: Automation Requirements */}
        {step === 2 && (
          <div className="space-y-6">
            <div>
              <h2 className="text-xl font-semibold text-slate-900">Automation Requirements</h2>
              <p className="text-sm text-slate-500 mt-1">
                Select every smart home capability you want matched against our product catalogue.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {AUTOMATION_REQUIREMENTS.map((req) => {
                const selected = requestedAutomations.includes(req);
                return (
                  <button
                    key={req}
                    type="button"
                    onClick={() => toggleGlobalAutomation(req)}
                    className={`flex items-center justify-between px-3.5 py-2.5 border rounded-lg text-sm text-left transition-colors ${
                      selected
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <span className="flex items-center gap-2 truncate">
                      <Cpu className="w-3.5 h-3.5 shrink-0 opacity-75" />
                      <span className="truncate">{req}</span>
                    </span>
                    {selected && <Check className="w-4 h-4 shrink-0" />}
                  </button>
                );
              })}
            </div>

            {requestedAutomations.includes('Custom requirements') && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Describe Your Custom Requirements
                </label>
                <textarea
                  rows={3}
                  value={customRequirementText}
                  onChange={(e) => setCustomRequirementText(e.target.value)}
                  placeholder="E.g., motorized pergola louver control, aquarium dosing automation, or KNX scene panels..."
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
                />
              </div>
            )}
          </div>
        )}

        {/* Step 4: Preferences */}
        {step === 3 && (
          <div className="space-y-6">
            <div>
              <h2 className="text-xl font-semibold text-slate-900">
                Ecosystem, Connectivity & Budget
              </h2>
              <p className="text-sm text-slate-500 mt-1">
                Our matching engine strictly enforces ecosystem and wiring compatibility rules from our database.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Minimum Budget ({settings.currencyCode})
                </label>
                <input
                  type="number"
                  min={0}
                  step={5000}
                  value={budgetMin}
                  onChange={(e) => setBudgetMin(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg tabular-nums focus:outline-none focus:border-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Maximum Budget ({settings.currencyCode})
                </label>
                <input
                  type="number"
                  min={0}
                  step={5000}
                  value={budgetMax}
                  onChange={(e) => setBudgetMax(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg tabular-nums focus:outline-none focus:border-slate-900"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-2">
                Preferred Smart Home Ecosystem
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                {SMART_ECOSYSTEMS.map((eco) => (
                  <button
                    key={eco}
                    type="button"
                    onClick={() => setPreferredEcosystem(eco)}
                    className={`px-3 py-2.5 border rounded-lg text-xs font-medium transition-colors ${
                      preferredEcosystem === eco
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    {eco}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-2">
                  Connectivity Preference
                </label>
                <div className="space-y-2">
                  {CONNECTIVITY_PREFERENCES.map((cp) => (
                    <button
                      key={cp}
                      type="button"
                      onClick={() => setConnectivityPreference(cp)}
                      className={`w-full flex items-center justify-between px-3.5 py-2.5 border rounded-lg text-sm transition-colors ${
                        connectivityPreference === cp
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <span>{cp}</span>
                      {connectivityPreference === cp && <Sliders className="w-4 h-4" />}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-2">
                  Project Stage
                </label>
                <div className="space-y-2">
                  {INSTALLATION_TYPES.map((it) => (
                    <button
                      key={it}
                      type="button"
                      onClick={() => setInstallationType(it)}
                      className={`w-full flex items-center justify-between px-3.5 py-2.5 border rounded-lg text-sm transition-colors ${
                        installationType === it
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <span>{it}</span>
                      {installationType === it && <CheckCircle2 className="w-4 h-4" />}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Additional Requirements or Architectural Notes
              </label>
              <textarea
                rows={3}
                maxLength={1500}
                value={additionalRequirements}
                onChange={(e) => setAdditionalRequirements(e.target.value)}
                placeholder="Share switchboard module standards, existing Wi-Fi setup, door material, or timeline..."
                className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
              />
            </div>
          </div>
        )}

        {/* Step 5: Review & Submit */}
        {step === 4 && (
          <div className="space-y-6">
            <div>
              <h2 className="text-xl font-semibold text-slate-900">Review & Run Catalogue Match</h2>
              <p className="text-sm text-slate-500 mt-1">
                Submitting saves your enquiry to Firestore and runs our deterministic matching engine against active catalogue inventory.
              </p>
            </div>

            <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
              <div className="p-4 flex flex-col sm:flex-row sm:justify-between gap-2">
                <span className="text-xs font-medium text-slate-500">Property</span>
                <span className="text-sm font-medium text-slate-900 tabular-nums">
                  {propertyType} · {floors} Floor(s) · {totalRooms} Room(s)
                </span>
              </div>
              <div className="p-4 flex flex-col sm:flex-row sm:justify-between gap-2">
                <span className="text-xs font-medium text-slate-500">Selected Rooms</span>
                <span className="text-sm text-slate-900 text-right">
                  {selectedRooms.join(' · ')}
                </span>
              </div>
              <div className="p-4 flex flex-col sm:flex-row sm:justify-between gap-2">
                <span className="text-xs font-medium text-slate-500">Automations ({requestedAutomations.length})</span>
                <span className="text-sm text-slate-900 text-right max-w-lg">
                  {requestedAutomations.join(' · ')}
                </span>
              </div>
              <div className="p-4 flex flex-col sm:flex-row sm:justify-between gap-2">
                <span className="text-xs font-medium text-slate-500">Preferences</span>
                <span className="text-sm text-slate-900 text-right">
                  {preferredEcosystem} · {connectivityPreference} · {installationType}
                </span>
              </div>
              <div className="p-4 flex flex-col sm:flex-row sm:justify-between gap-2">
                <span className="text-xs font-medium text-slate-500">Target Budget</span>
                <span className="text-sm font-semibold text-slate-900 tabular-nums">
                  {formatCurrency(budgetMin, settings.currencySymbol)} –{' '}
                  {formatCurrency(budgetMax, settings.currencySymbol)}
                </span>
              </div>
            </div>

            {!user && (
              <div className="p-4 rounded-lg bg-amber-50 border border-amber-200 text-sm text-amber-900">
                Please sign in or create a customer account to submit your enquiry and receive your quotation.
              </div>
            )}
          </div>
        )}

        {/* Wizard Footer Actions */}
        <div className="mt-8 pt-6 border-t border-slate-200 flex items-center justify-between">
          <button
            type="button"
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            disabled={step === 0 || submitting}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>

          {step < STEPS.length - 1 ? (
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors"
            >
              Continue
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSubmit}
              disabled={submitting}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors"
            >
              {submitting
                ? 'Matching Catalogue...'
                : user
                ? 'Submit & Generate Quotation'
                : 'Sign In to Submit'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
