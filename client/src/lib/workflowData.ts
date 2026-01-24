import type { WorkflowStep, SwimLaneEntity } from "@shared/schema";

// Standard Flowchart Steps
export const flowchartSteps: WorkflowStep[] = [
  {
    id: "start",
    label: "Start",
    description: "Customer initiates contact",
    symbol: "terminal",
    nextSteps: ["contact"]
  },
  {
    id: "contact",
    label: "Customer Contact",
    description: "Via web form, voicemail, or email",
    symbol: "data",
    nextSteps: ["receive"]
  },
  {
    id: "receive",
    label: "Receive Inquiry",
    description: "Operations Manager receives and logs inquiry",
    symbol: "process",
    nextSteps: ["qualify"]
  },
  {
    id: "qualify",
    label: "Qualify Lead",
    description: "Review customer details and fundraiser requirements",
    symbol: "process",
    nextSteps: ["decision1"]
  },
  {
    id: "decision1",
    label: "Customer Ready?",
    description: "Is customer ready to proceed with fundraiser?",
    symbol: "decision",
    yesPath: "send_info",
    noPath: "follow_up"
  },
  {
    id: "follow_up",
    label: "Follow Up",
    description: "Schedule follow-up contact",
    symbol: "process",
    nextSteps: ["decision1"]
  },
  {
    id: "send_info",
    label: "Send Fundraiser Kit",
    description: "Send pricing, materials, and order forms",
    symbol: "document",
    nextSteps: ["customer_sales"]
  },
  {
    id: "customer_sales",
    label: "Customer Conducts Sales",
    description: "Customer sells pepperoni rolls to participants",
    symbol: "process",
    nextSteps: ["collect_orders"]
  },
  {
    id: "collect_orders",
    label: "Collect Individual Orders",
    description: "Customer gathers orders from participants",
    symbol: "data",
    nextSteps: ["aggregate"]
  },
  {
    id: "aggregate",
    label: "Aggregate Orders",
    description: "Customer consolidates all individual orders",
    symbol: "process",
    nextSteps: ["submit_order"]
  },
  {
    id: "submit_order",
    label: "Submit Final Order",
    description: "Customer submits consolidated order via Order Collection form",
    symbol: "document",
    nextSteps: ["calculate_tax"]
  },
  {
    id: "calculate_tax",
    label: "Calculate Tax & Fees",
    description: "System applies state-based tax (WV required, OH/PA optional) and delivery fees",
    symbol: "process",
    nextSteps: ["decision2"]
  },
  {
    id: "decision2",
    label: "Before Cutoff?",
    description: "Is order submitted before cutoff date?",
    symbol: "decision",
    yesPath: "process_order",
    noPath: "reschedule"
  },
  {
    id: "reschedule",
    label: "Reschedule",
    description: "Move to next available production window",
    symbol: "process",
    nextSteps: ["notify_customer"]
  },
  {
    id: "notify_customer",
    label: "Notify Customer",
    description: "Inform customer of new timeline",
    symbol: "document",
    nextSteps: ["process_order"]
  },
  {
    id: "process_order",
    label: "Process Order",
    description: "Verify quantities and calculate pricing",
    symbol: "process",
    nextSteps: ["generate_invoice"]
  },
  {
    id: "generate_invoice",
    label: "Generate Invoice",
    description: "Create and send invoice to customer",
    symbol: "document",
    nextSteps: ["decision3"]
  },
  {
    id: "decision3",
    label: "Payment Received?",
    description: "Has customer paid the invoice?",
    symbol: "decision",
    yesPath: "schedule_production",
    noPath: "payment_reminder"
  },
  {
    id: "payment_reminder",
    label: "Send Reminder",
    description: "Send payment reminder to customer",
    symbol: "document",
    nextSteps: ["decision3"]
  },
  {
    id: "schedule_production",
    label: "Schedule Production",
    description: "Add order to production queue using lead time templates for milestone dates",
    symbol: "process",
    nextSteps: ["production"]
  },
  {
    id: "production",
    label: "Produce Pepperoni Rolls",
    description: "Manufacturing at central facility",
    symbol: "process",
    nextSteps: ["quality_check"]
  },
  {
    id: "quality_check",
    label: "Quality Check",
    description: "Verify product quality and quantities",
    symbol: "process",
    nextSteps: ["schedule_delivery"]
  },
  {
    id: "schedule_delivery",
    label: "Schedule Delivery",
    description: "Set delivery date via Calendar/Kanban view (defaults to 9am)",
    symbol: "process",
    nextSteps: ["delivery_notice"]
  },
  {
    id: "delivery_notice",
    label: "Send Delivery Notice",
    description: "Notify customer of delivery date/time",
    symbol: "document",
    nextSteps: ["delivery"]
  },
  {
    id: "delivery",
    label: "Deliver Order",
    description: "Transport and deliver to customer location",
    symbol: "process",
    nextSteps: ["confirm"]
  },
  {
    id: "confirm",
    label: "Confirm Receipt",
    description: "Customer confirms delivery receipt",
    symbol: "data",
    nextSteps: ["feedback"]
  },
  {
    id: "feedback",
    label: "Collect Feedback",
    description: "Request customer satisfaction feedback",
    symbol: "data",
    nextSteps: ["end"]
  },
  {
    id: "end",
    label: "End",
    description: "Fundraiser complete",
    symbol: "terminal"
  }
];

// Swim Lane Entities
export const swimLanes: SwimLaneEntity[] = [
  {
    id: "customer",
    name: "Customer / Fundraiser Group",
    color: "hsl(var(--chart-1))",
    steps: [
      {
        id: "sl_contact",
        label: "Submit Inquiry",
        description: "Contact via web form, voicemail, or email",
        symbol: "terminal"
      },
      {
        id: "sl_receive_kit",
        label: "Receive Fundraiser Kit",
        description: "Get pricing and order materials",
        symbol: "document"
      },
      {
        id: "sl_sell",
        label: "Conduct Sales",
        description: "Sell pepperoni rolls to participants",
        symbol: "process"
      },
      {
        id: "sl_collect",
        label: "Collect Orders",
        description: "Gather orders from all participants",
        symbol: "data"
      },
      {
        id: "sl_aggregate",
        label: "Aggregate Orders",
        description: "Consolidate into single order",
        symbol: "process"
      },
      {
        id: "sl_submit",
        label: "Submit Order",
        description: "Send final order before cutoff",
        symbol: "document"
      },
      {
        id: "sl_pay",
        label: "Make Payment",
        description: "Pay invoice",
        symbol: "process"
      },
      {
        id: "sl_receive_delivery",
        label: "Receive Delivery",
        description: "Accept delivery at location",
        symbol: "terminal"
      }
    ]
  },
  {
    id: "operations",
    name: "Operations Manager",
    color: "hsl(var(--chart-2))",
    steps: [
      {
        id: "sl_receive_inquiry",
        label: "Receive Inquiry",
        description: "Log incoming lead in system",
        symbol: "data"
      },
      {
        id: "sl_qualify",
        label: "Qualify Lead",
        description: "Review and assess customer",
        symbol: "process"
      },
      {
        id: "sl_send_kit",
        label: "Send Fundraiser Kit",
        description: "Email materials and order forms",
        symbol: "document"
      },
      {
        id: "sl_process",
        label: "Process Order",
        description: "Calculate taxes, fees, and verify totals",
        symbol: "process"
      },
      {
        id: "sl_invoice",
        label: "Generate Invoice",
        description: "Create and send invoice",
        symbol: "document"
      },
      {
        id: "sl_schedule_prod",
        label: "Schedule Production",
        description: "Apply lead time template milestones",
        symbol: "process"
      },
      {
        id: "sl_schedule_del",
        label: "Schedule Delivery",
        description: "Set date via Calendar (9am default)",
        symbol: "process"
      },
      {
        id: "sl_notify_del",
        label: "Send Delivery Notice",
        description: "Notify customer of delivery",
        symbol: "document"
      }
    ]
  },
  {
    id: "production",
    name: "Production Team",
    color: "hsl(var(--chart-3))",
    steps: [
      {
        id: "sl_receive_schedule",
        label: "Receive Production Order",
        description: "Get order from operations",
        symbol: "data"
      },
      {
        id: "sl_produce",
        label: "Produce Pepperoni Rolls",
        description: "Manufacturing at central facility",
        symbol: "process"
      },
      {
        id: "sl_qc",
        label: "Quality Check",
        description: "Verify quality and quantities",
        symbol: "process"
      },
      {
        id: "sl_package",
        label: "Package Order",
        description: "Prepare for delivery",
        symbol: "process"
      }
    ]
  },
  {
    id: "delivery",
    name: "Delivery Team",
    color: "hsl(var(--chart-4))",
    steps: [
      {
        id: "sl_receive_package",
        label: "Receive Packaged Order",
        description: "Get order from production",
        symbol: "data"
      },
      {
        id: "sl_load",
        label: "Load Vehicle",
        description: "Prepare for transport",
        symbol: "process"
      },
      {
        id: "sl_transport",
        label: "Transport Order",
        description: "Drive to customer location",
        symbol: "process"
      },
      {
        id: "sl_deliver",
        label: "Deliver & Confirm",
        description: "Hand off and get signature",
        symbol: "terminal"
      }
    ]
  }
];

export const workflowData = {
  title: "Pepperoni Rollers Fundraising Workflow",
  description: "Complete order-to-delivery workflow for group fundraising campaigns",
  flowchartSteps,
  swimLanes
};
