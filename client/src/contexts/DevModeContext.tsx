import { createContext, useContext, useState, ReactNode } from "react";

interface DevModeState {
  enabled: boolean;
  selectedPreset: string;
  leadInquiry?: Record<string, any>;
}

interface DevModeContextType {
  devMode: boolean;
  setDevMode: (value: boolean) => void;
  devModeState: DevModeState;
  setDevModeEnabled: (enabled: boolean) => void;
  selectPreset: (presetId: string, formType: string) => void;
  getSampleData: (formType: string) => Record<string, any> | null;
}

const DevModeContext = createContext<DevModeContextType | undefined>(undefined);

export function DevModeProvider({ children }: { children: ReactNode }) {
  const [devModeState, setDevModeState] = useState<DevModeState>({
    enabled: false,
    selectedPreset: "",
    leadInquiry: undefined,
  });

  const setDevModeEnabled = (enabled: boolean) => {
    setDevModeState(prev => ({
      ...prev,
      enabled,
      selectedPreset: "",
      leadInquiry: undefined,
    }));
  };

  const selectPreset = (presetId: string, formType: string) => {
    const presets = sampleDataPresets[formType as keyof typeof sampleDataPresets];
    if (!presets) return;

    const preset = presets.find((p: any) => p.id === presetId);
    if (!preset) return;

    setDevModeState(prev => ({
      ...prev,
      selectedPreset: presetId,
      [formType]: preset.data,
    }));
  };

  const getSampleData = (formType: string) => {
    if (!devModeState.enabled || !devModeState.selectedPreset) {
      return null;
    }

    const presets = sampleDataPresets[formType as keyof typeof sampleDataPresets];
    if (!presets) return null;

    const preset = presets.find((p: any) => p.id === devModeState.selectedPreset);
    return preset ? preset.data : null;
  };

  const value: DevModeContextType = {
    devMode: devModeState.enabled,
    setDevMode: setDevModeEnabled,
    devModeState,
    setDevModeEnabled,
    selectPreset,
    getSampleData,
  };

  return (
    <DevModeContext.Provider value={value}>
      {children}
    </DevModeContext.Provider>
  );
}

export function useDevMode() {
  const context = useContext(DevModeContext);
  if (context === undefined) {
    throw new Error("useDevMode must be used within a DevModeProvider");
  }
  return context;
}

// Sample data presets for forms
export const sampleDataPresets = {
  leadInquiry: [
    {
      id: "school-1",
      label: "Lincoln Elementary School",
      data: {
        organizationName: "Lincoln Elementary School",
        organizationType: "School",
        address: "456 Oak Street",
        city: "Dover",
        state: "Ohio",
        zipCode: "44622",
        firstName: "Sarah",
        lastName: "Johnson",
        email: "sjohnson@lincoln.edu",
        phone: "(330) 555-1234",
        role: "Teacher",
        fundraiserGoal: "$2,000",
        participantCount: "25",
        preferredStartDate: "2026-02-15",
        additionalNotes: "5th grade class fundraiser for field trip",
        leadSource: "Google Search",
      },
    },
    {
      id: "church-1",
      label: "First Baptist Church Youth",
      data: {
        organizationName: "First Baptist Church Youth Group",
        organizationType: "Church",
        address: "789 Main Street",
        city: "New Philadelphia",
        state: "Ohio",
        zipCode: "44663",
        firstName: "Michael",
        lastName: "Williams",
        email: "mwilliams@firstbaptist.org",
        phone: "(330) 555-5678",
        role: "Director",
        fundraiserGoal: "$3,500",
        participantCount: "18",
        preferredStartDate: "2026-03-01",
        additionalNotes: "Youth mission trip fundraiser",
        leadSource: "Referral from Friend",
      },
    },
    {
      id: "sports-1",
      label: "Tuscarawas Travel Baseball",
      data: {
        organizationName: "Tuscarawas Travel Baseball",
        organizationType: "Sports Team",
        address: "123 Stadium Drive",
        city: "Uhrichsville",
        state: "Ohio",
        zipCode: "44683",
        firstName: "David",
        lastName: "Miller",
        email: "coach.miller@gmail.com",
        phone: "(330) 555-9012",
        role: "Coach",
        fundraiserGoal: "$5,000",
        participantCount: "14",
        preferredStartDate: "2026-01-20",
        additionalNotes: "Tournament fees and new equipment",
        leadSource: "Past Customer",
      },
    },
  ],
  orderCollection: [
    {
      id: "order-1",
      label: "Small Order (15 rolls)",
      data: {
        organizationName: "Lincoln Elementary School",
        contactName: "Sarah Johnson",
        contactEmail: "sjohnson@lincoln.edu",
        contactPhone: "(330) 555-1234",
        notes: "Please include extra napkins",
        items: [
          { productId: "prod-1", productName: "Classic Pepperoni Roll", quantity: 10, unitPrice: 3.50, participantName: "Emma" },
          { productId: "prod-2", productName: "Cheese Lovers Roll", quantity: 5, unitPrice: 3.50, participantName: "Emma" },
          { productId: "prod-3", productName: "Spicy Jalapeño Roll", quantity: 0, unitPrice: 4.00, participantName: "" },
          { productId: "prod-4", productName: "Supreme Roll", quantity: 0, unitPrice: 4.50, participantName: "" },
          { productId: "prod-5", productName: "Party Pack (12 rolls)", quantity: 0, unitPrice: 36.00, participantName: "" },
        ],
      },
    },
    {
      id: "order-2",
      label: "Medium Order (50 rolls)",
      data: {
        organizationName: "First Baptist Church",
        contactName: "Michael Williams",
        contactEmail: "mwilliams@firstbaptist.org",
        contactPhone: "(330) 555-5678",
        notes: "For Sunday potluck",
        items: [
          { productId: "prod-1", productName: "Classic Pepperoni Roll", quantity: 24, unitPrice: 3.50, participantName: "Youth Group" },
          { productId: "prod-2", productName: "Cheese Lovers Roll", quantity: 12, unitPrice: 3.50, participantName: "Youth Group" },
          { productId: "prod-3", productName: "Spicy Jalapeño Roll", quantity: 8, unitPrice: 4.00, participantName: "Youth Group" },
          { productId: "prod-4", productName: "Supreme Roll", quantity: 6, unitPrice: 4.50, participantName: "Youth Group" },
          { productId: "prod-5", productName: "Party Pack (12 rolls)", quantity: 0, unitPrice: 36.00, participantName: "" },
        ],
      },
    },
    {
      id: "order-3",
      label: "Large Order (Party Packs)",
      data: {
        organizationName: "Tuscarawas Travel Baseball",
        contactName: "David Miller",
        contactEmail: "coach.miller@gmail.com",
        contactPhone: "(330) 555-9012",
        notes: "For team banquet",
        items: [
          { productId: "prod-1", productName: "Classic Pepperoni Roll", quantity: 0, unitPrice: 3.50, participantName: "" },
          { productId: "prod-2", productName: "Cheese Lovers Roll", quantity: 0, unitPrice: 3.50, participantName: "" },
          { productId: "prod-3", productName: "Spicy Jalapeño Roll", quantity: 0, unitPrice: 4.00, participantName: "" },
          { productId: "prod-4", productName: "Supreme Roll", quantity: 0, unitPrice: 4.50, participantName: "" },
          { productId: "prod-5", productName: "Party Pack (12 rolls)", quantity: 5, unitPrice: 36.00, participantName: "Team" },
        ],
      },
    },
  ],
  deliveryTracking: [
    {
      id: "delivery-1",
      label: "School Delivery - Morning",
      data: {
        orderId: "ORD-2026-001",
        scheduledDate: "2026-02-20",
        timeWindow: "8:00 AM - 10:00 AM",
        deliveryAddress: "456 Oak Street",
        deliveryCity: "Dover",
        deliveryState: "Ohio",
        deliveryZip: "44622",
        driverName: "Tom Harris",
        driverPhone: "(330) 555-3456",
        notes: "Deliver to main office, ask for front desk",
      },
    },
    {
      id: "delivery-2",
      label: "Church Delivery - Afternoon",
      data: {
        orderId: "ORD-2026-002",
        scheduledDate: "2026-02-22",
        timeWindow: "2:00 PM - 4:00 PM",
        deliveryAddress: "789 Main Street",
        deliveryCity: "New Philadelphia",
        deliveryState: "Ohio",
        deliveryZip: "44663",
        driverName: "Tom Harris",
        driverPhone: "(330) 555-3456",
        notes: "Use back entrance near fellowship hall",
      },
    },
    {
      id: "delivery-3",
      label: "Sports Complex - Evening",
      data: {
        orderId: "ORD-2026-003",
        scheduledDate: "2026-02-25",
        timeWindow: "4:00 PM - 6:00 PM",
        deliveryAddress: "123 Stadium Drive",
        deliveryCity: "Uhrichsville",
        deliveryState: "Ohio",
        deliveryZip: "44683",
        driverName: "Mike Johnson",
        driverPhone: "(330) 555-7890",
        notes: "Meet at concession stand",
      },
    },
  ],
  feedback: [
    {
      id: "feedback-1",
      label: "5-Star Review",
      data: {
        overallRating: 5,
        productQuality: 5,
        deliveryExperience: 5,
        wouldRecommend: true,
        comments: "The pepperoni rolls were absolutely delicious! Our students loved them and we raised more than expected. Will definitely do this again next year!",
        issues: "",
      },
    },
    {
      id: "feedback-2",
      label: "Good Review with Minor Issue",
      data: {
        overallRating: 4,
        productQuality: 5,
        deliveryExperience: 3,
        wouldRecommend: true,
        comments: "Great product, everyone loved the rolls. Delivery was a bit late but the driver was apologetic.",
        issues: "Delivery arrived 30 minutes past the scheduled window",
      },
    },
    {
      id: "feedback-3",
      label: "Mixed Review",
      data: {
        overallRating: 3,
        productQuality: 4,
        deliveryExperience: 4,
        wouldRecommend: true,
        comments: "Good overall experience. The rolls were tasty but we expected them to be a bit larger based on the description.",
        issues: "Product size was smaller than expected",
      },
    },
  ],
};
