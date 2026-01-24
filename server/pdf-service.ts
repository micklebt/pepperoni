import { PDFDocument, StandardFonts, rgb, PDFPage, PDFFont } from 'pdf-lib';
import { storage } from './storage';
import { configService } from './config-service';

interface AppConfig {
  branding: {
    companyName: string;
    tagline: string;
    supportEmail: string;
    supportPhone: string;
    websiteUrl: string;
  };
  products: Array<{
    id: string;
    name: string;
    pricePerUnit: number;
    description: string;
  }>;
  businessRules: {
    profitMarginPercent: number;
  };
}

async function loadConfig(): Promise<AppConfig> {
  return await configService.get() as AppConfig;
}

const PAGE_WIDTH = 612;  // 8.5 inches in points
const PAGE_HEIGHT = 792; // 11 inches in points
const MARGIN = 50;

async function drawHeader(page: PDFPage, font: PDFFont, boldFont: PDFFont, config: AppConfig, title: string) {
  const { height } = page.getSize();
  
  page.drawText(config.branding.companyName, {
    x: MARGIN,
    y: height - MARGIN,
    size: 24,
    font: boldFont,
    color: rgb(0.8, 0.2, 0.1),
  });
  
  page.drawText(config.branding.tagline, {
    x: MARGIN,
    y: height - MARGIN - 18,
    size: 10,
    font: font,
    color: rgb(0.4, 0.4, 0.4),
  });
  
  page.drawText(title, {
    x: MARGIN,
    y: height - MARGIN - 50,
    size: 18,
    font: boldFont,
    color: rgb(0.1, 0.1, 0.1),
  });
  
  page.drawLine({
    start: { x: MARGIN, y: height - MARGIN - 60 },
    end: { x: PAGE_WIDTH - MARGIN, y: height - MARGIN - 60 },
    thickness: 1,
    color: rgb(0.8, 0.2, 0.1),
  });
  
  return height - MARGIN - 80;
}

function drawFooter(page: PDFPage, font: PDFFont, config: AppConfig) {
  page.drawText(`${config.branding.supportPhone}  |  ${config.branding.supportEmail}  |  ${config.branding.websiteUrl}`, {
    x: MARGIN,
    y: 30,
    size: 8,
    font: font,
    color: rgb(0.5, 0.5, 0.5),
  });
}

export async function generateOrderFormPdf(campaignId: string): Promise<Uint8Array> {
  const config = await loadConfig();
  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  
  const campaign = await storage.getCampaign(campaignId);
  if (!campaign) throw new Error('Campaign not found');
  
  const organization = campaign.organizationId 
    ? await storage.getOrganization(campaign.organizationId)
    : null;
  
  const products = await storage.getProducts();
  const activeProducts = products.filter(p => p.isActive);
  
  const page = pdfDoc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  let yPos = await drawHeader(page, font, boldFont, config, 'Order Collection Form');
  
  page.drawText(`Campaign: ${campaign.name}`, {
    x: MARGIN,
    y: yPos,
    size: 14,
    font: boldFont,
    color: rgb(0.1, 0.1, 0.1),
  });
  yPos -= 20;
  
  if (organization) {
    page.drawText(`Organization: ${organization.name}`, {
      x: MARGIN,
      y: yPos,
      size: 11,
      font: font,
      color: rgb(0.3, 0.3, 0.3),
    });
    yPos -= 16;
  }
  
  if (campaign.endDate) {
    const endDate = new Date(campaign.endDate).toLocaleDateString('en-US', { 
      month: 'long', day: 'numeric', year: 'numeric' 
    });
    page.drawText(`Order Deadline: ${endDate}`, {
      x: MARGIN,
      y: yPos,
      size: 11,
      font: font,
      color: rgb(0.3, 0.3, 0.3),
    });
    yPos -= 16;
  }
  
  yPos -= 20;
  
  page.drawText('Seller Name: _______________________________', {
    x: MARGIN,
    y: yPos,
    size: 11,
    font: font,
    color: rgb(0.1, 0.1, 0.1),
  });
  
  page.drawText('Group/Class: _______________________________', {
    x: PAGE_WIDTH / 2,
    y: yPos,
    size: 11,
    font: font,
    color: rgb(0.1, 0.1, 0.1),
  });
  yPos -= 40;
  
  const tableStartY = yPos;
  const colWidths = [220, 80, 80, 80];
  const colX = [MARGIN, MARGIN + colWidths[0], MARGIN + colWidths[0] + colWidths[1], MARGIN + colWidths[0] + colWidths[1] + colWidths[2]];
  
  page.drawRectangle({
    x: MARGIN,
    y: yPos - 20,
    width: PAGE_WIDTH - 2 * MARGIN,
    height: 25,
    color: rgb(0.8, 0.2, 0.1),
  });
  
  page.drawText('Product', { x: colX[0] + 5, y: yPos - 14, size: 10, font: boldFont, color: rgb(1, 1, 1) });
  page.drawText('Price', { x: colX[1] + 5, y: yPos - 14, size: 10, font: boldFont, color: rgb(1, 1, 1) });
  page.drawText('Qty', { x: colX[2] + 5, y: yPos - 14, size: 10, font: boldFont, color: rgb(1, 1, 1) });
  page.drawText('Total', { x: colX[3] + 5, y: yPos - 14, size: 10, font: boldFont, color: rgb(1, 1, 1) });
  
  yPos -= 25;
  
  for (let i = 0; i < activeProducts.length; i++) {
    const product = activeProducts[i];
    const rowY = yPos - (i * 30);
    
    if (i % 2 === 0) {
      page.drawRectangle({
        x: MARGIN,
        y: rowY - 22,
        width: PAGE_WIDTH - 2 * MARGIN,
        height: 28,
        color: rgb(0.95, 0.95, 0.95),
      });
    }
    
    page.drawText(product.name, { x: colX[0] + 5, y: rowY - 14, size: 10, font: font, color: rgb(0.1, 0.1, 0.1) });
    page.drawText(`$${Number(product.fundraiserPrice).toFixed(2)}`, { x: colX[1] + 5, y: rowY - 14, size: 10, font: font, color: rgb(0.1, 0.1, 0.1) });
    
    page.drawRectangle({
      x: colX[2] + 5,
      y: rowY - 18,
      width: 50,
      height: 20,
      borderColor: rgb(0.7, 0.7, 0.7),
      borderWidth: 1,
    });
    
    page.drawText('$________', { x: colX[3] + 5, y: rowY - 14, size: 10, font: font, color: rgb(0.1, 0.1, 0.1) });
    
    yPos = rowY;
  }
  
  yPos -= 50;
  
  page.drawLine({
    start: { x: PAGE_WIDTH - MARGIN - 150, y: yPos },
    end: { x: PAGE_WIDTH - MARGIN, y: yPos },
    thickness: 1,
    color: rgb(0.1, 0.1, 0.1),
  });
  
  page.drawText('GRAND TOTAL:', { x: PAGE_WIDTH - MARGIN - 200, y: yPos - 5, size: 12, font: boldFont, color: rgb(0.1, 0.1, 0.1) });
  page.drawText('$__________', { x: PAGE_WIDTH - MARGIN - 80, y: yPos - 5, size: 12, font: font, color: rgb(0.1, 0.1, 0.1) });
  
  yPos -= 50;
  
  page.drawText(`Your group keeps ${config.businessRules.profitMarginPercent}% of all sales!`, {
    x: MARGIN,
    y: yPos,
    size: 12,
    font: boldFont,
    color: rgb(0.2, 0.6, 0.2),
  });
  
  drawFooter(page, font, config);
  
  return pdfDoc.save();
}

export async function generateSalesFlyerPdf(campaignId: string): Promise<Uint8Array> {
  const config = await loadConfig();
  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  
  const campaign = await storage.getCampaign(campaignId);
  if (!campaign) throw new Error('Campaign not found');
  
  const organization = campaign.organizationId 
    ? await storage.getOrganization(campaign.organizationId)
    : null;
  
  const products = await storage.getProducts();
  const activeProducts = products.filter(p => p.isActive);
  
  const page = pdfDoc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  const { height } = page.getSize();
  
  page.drawRectangle({
    x: 0,
    y: height - 120,
    width: PAGE_WIDTH,
    height: 120,
    color: rgb(0.8, 0.2, 0.1),
  });
  
  page.drawText(config.branding.companyName.toUpperCase(), {
    x: MARGIN,
    y: height - 60,
    size: 36,
    font: boldFont,
    color: rgb(1, 1, 1),
  });
  
  page.drawText('FUNDRAISER', {
    x: MARGIN,
    y: height - 95,
    size: 24,
    font: font,
    color: rgb(1, 1, 0.8),
  });
  
  let yPos = height - 160;
  
  if (organization) {
    page.drawText(`Supporting: ${organization.name}`, {
      x: MARGIN,
      y: yPos,
      size: 16,
      font: boldFont,
      color: rgb(0.1, 0.1, 0.1),
    });
    yPos -= 30;
  }
  
  page.drawText(campaign.name, {
    x: MARGIN,
    y: yPos,
    size: 14,
    font: font,
    color: rgb(0.3, 0.3, 0.3),
  });
  yPos -= 40;
  
  page.drawText('Our Delicious Products:', {
    x: MARGIN,
    y: yPos,
    size: 14,
    font: boldFont,
    color: rgb(0.8, 0.2, 0.1),
  });
  yPos -= 25;
  
  for (const product of activeProducts) {
    page.drawText(`• ${product.name}`, {
      x: MARGIN + 20,
      y: yPos,
      size: 12,
      font: boldFont,
      color: rgb(0.1, 0.1, 0.1),
    });
    
    page.drawText(`$${Number(product.fundraiserPrice).toFixed(2)}`, {
      x: PAGE_WIDTH - MARGIN - 60,
      y: yPos,
      size: 12,
      font: boldFont,
      color: rgb(0.2, 0.6, 0.2),
    });
    yPos -= 18;
    
    if (product.description) {
      page.drawText(product.description, {
        x: MARGIN + 30,
        y: yPos,
        size: 9,
        font: font,
        color: rgb(0.5, 0.5, 0.5),
      });
      yPos -= 20;
    }
  }
  
  yPos -= 20;
  
  page.drawRectangle({
    x: MARGIN,
    y: yPos - 50,
    width: PAGE_WIDTH - 2 * MARGIN,
    height: 60,
    color: rgb(0.95, 0.95, 0.9),
    borderColor: rgb(0.8, 0.2, 0.1),
    borderWidth: 2,
  });
  
  page.drawText(`Your group keeps ${config.businessRules.profitMarginPercent}% of every sale!`, {
    x: MARGIN + 20,
    y: yPos - 25,
    size: 16,
    font: boldFont,
    color: rgb(0.2, 0.6, 0.2),
  });
  
  if (campaign.endDate) {
    const endDate = new Date(campaign.endDate).toLocaleDateString('en-US', { 
      month: 'long', day: 'numeric', year: 'numeric' 
    });
    page.drawText(`Order by: ${endDate}`, {
      x: MARGIN + 20,
      y: yPos - 42,
      size: 11,
      font: font,
      color: rgb(0.3, 0.3, 0.3),
    });
  }
  
  yPos -= 80;
  
  page.drawText('How to Order:', {
    x: MARGIN,
    y: yPos,
    size: 14,
    font: boldFont,
    color: rgb(0.1, 0.1, 0.1),
  });
  yPos -= 20;
  
  const instructions = [
    '1. Choose your favorite products from the list above',
    '2. Fill out the order form with quantities',
    '3. Submit your order to your coordinator',
    '4. Payment is due when you place your order',
  ];
  
  for (const instruction of instructions) {
    page.drawText(instruction, {
      x: MARGIN + 10,
      y: yPos,
      size: 10,
      font: font,
      color: rgb(0.3, 0.3, 0.3),
    });
    yPos -= 16;
  }
  
  drawFooter(page, font, config);
  
  return pdfDoc.save();
}

export async function generateHowWeDoItPdf(): Promise<Uint8Array> {
  const config = await loadConfig();
  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  
  const page = pdfDoc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  let yPos = await drawHeader(page, font, boldFont, config, 'How We Do It');
  
  const sections = [
    {
      title: 'Step 1: Get Started',
      content: [
        'Contact us to schedule your fundraiser',
        'We provide all materials: flyers, order forms, and collection sheets',
        'Set your campaign dates and goals',
      ]
    },
    {
      title: 'Step 2: Collect Orders',
      content: [
        'Distribute order forms to your group',
        'Sellers collect orders from friends, family, and neighbors',
        'Orders and payments are collected by the coordinator',
      ]
    },
    {
      title: 'Step 3: Submit Your Order',
      content: [
        'Complete the master order form with totals',
        'Submit your order by the deadline',
        'We confirm receipt and production timeline',
      ]
    },
    {
      title: 'Step 4: Fresh Delivery',
      content: [
        'We prepare your order fresh',
        'Delivery to your location on the scheduled date',
        'All items packaged and ready for distribution',
      ]
    },
    {
      title: 'Step 5: Get Paid',
      content: [
        `Your group keeps ${config.businessRules.profitMarginPercent}% of all sales`,
        'Profit check issued within 7 days of delivery',
        'That\'s it - easy fundraising!',
      ]
    },
  ];
  
  for (const section of sections) {
    page.drawText(section.title, {
      x: MARGIN,
      y: yPos,
      size: 14,
      font: boldFont,
      color: rgb(0.8, 0.2, 0.1),
    });
    yPos -= 18;
    
    for (const item of section.content) {
      page.drawText(`• ${item}`, {
        x: MARGIN + 15,
        y: yPos,
        size: 10,
        font: font,
        color: rgb(0.2, 0.2, 0.2),
      });
      yPos -= 14;
    }
    yPos -= 15;
  }
  
  yPos -= 10;
  page.drawRectangle({
    x: MARGIN,
    y: yPos - 45,
    width: PAGE_WIDTH - 2 * MARGIN,
    height: 50,
    color: rgb(0.95, 0.95, 0.9),
    borderColor: rgb(0.8, 0.2, 0.1),
    borderWidth: 1,
  });
  
  page.drawText('Questions? We\'re here to help!', {
    x: MARGIN + 20,
    y: yPos - 20,
    size: 12,
    font: boldFont,
    color: rgb(0.1, 0.1, 0.1),
  });
  
  page.drawText(`Call ${config.branding.supportPhone} or email ${config.branding.supportEmail}`, {
    x: MARGIN + 20,
    y: yPos - 36,
    size: 10,
    font: font,
    color: rgb(0.3, 0.3, 0.3),
  });
  
  drawFooter(page, font, config);
  
  return pdfDoc.save();
}

export async function generateInfoFlowPdf(campaignId?: string): Promise<Uint8Array> {
  const config = await loadConfig();
  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  
  let campaign = null;
  let organization = null;
  
  if (campaignId) {
    campaign = await storage.getCampaign(campaignId);
    if (campaign?.organizationId) {
      organization = await storage.getOrganization(campaign.organizationId);
    }
  }
  
  const page = pdfDoc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  let yPos = await drawHeader(page, font, boldFont, config, 'Fundraiser Timeline & Information Flow');
  
  if (campaign) {
    page.drawText(`Campaign: ${campaign.name}`, {
      x: MARGIN,
      y: yPos,
      size: 12,
      font: boldFont,
      color: rgb(0.1, 0.1, 0.1),
    });
    yPos -= 16;
    
    if (organization) {
      page.drawText(`Organization: ${organization.name}`, {
        x: MARGIN,
        y: yPos,
        size: 10,
        font: font,
        color: rgb(0.4, 0.4, 0.4),
      });
      yPos -= 20;
    }
  }
  
  yPos -= 10;
  
  const timeline = [
    {
      phase: 'KICKOFF',
      color: rgb(0.2, 0.6, 0.2),
      items: campaign?.startDate 
        ? [`Campaign Start: ${new Date(campaign.startDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`]
        : ['Campaign materials distributed', 'Coordinator training complete'],
    },
    {
      phase: 'COLLECTION',
      color: rgb(0.2, 0.4, 0.8),
      items: [
        'Sellers collect orders from customers',
        'Coordinator tracks progress',
        'Weekly check-ins with Pepperoni Rollers team',
      ],
    },
    {
      phase: 'DEADLINE',
      color: rgb(0.9, 0.6, 0.1),
      items: campaign?.endDate 
        ? [`Orders Due: ${new Date(campaign.endDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`]
        : ['Final orders submitted', 'Payment collected from all sellers'],
    },
    {
      phase: 'PRODUCTION',
      color: rgb(0.6, 0.2, 0.6),
      items: [
        'Orders processed and confirmed',
        'Fresh products prepared',
        'Quality check before packaging',
      ],
    },
    {
      phase: 'DELIVERY',
      color: rgb(0.8, 0.2, 0.1),
      items: campaign?.expectedDeliveryDate 
        ? [`Delivery Date: ${new Date(campaign.expectedDeliveryDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`]
        : ['Products delivered to location', 'Coordinator verifies order'],
    },
    {
      phase: 'COMPLETION',
      color: rgb(0.1, 0.5, 0.1),
      items: [
        'Products distributed to sellers',
        `Profit check issued (${config.businessRules.profitMarginPercent}% of sales)`,
        'Thank you and feedback follow-up',
      ],
    },
  ];
  
  const boxWidth = (PAGE_WIDTH - 2 * MARGIN - 20) / 2;
  const boxHeight = 90;
  let col = 0;
  
  for (let i = 0; i < timeline.length; i++) {
    const phase = timeline[i];
    const row = Math.floor(i / 2);
    col = i % 2;
    
    const boxX = MARGIN + col * (boxWidth + 20);
    const boxY = yPos - (row * (boxHeight + 15));
    
    page.drawRectangle({
      x: boxX,
      y: boxY - boxHeight,
      width: boxWidth,
      height: boxHeight,
      borderColor: phase.color,
      borderWidth: 2,
      color: rgb(0.98, 0.98, 0.98),
    });
    
    page.drawRectangle({
      x: boxX,
      y: boxY - 22,
      width: boxWidth,
      height: 22,
      color: phase.color,
    });
    
    page.drawText(phase.phase, {
      x: boxX + 10,
      y: boxY - 16,
      size: 11,
      font: boldFont,
      color: rgb(1, 1, 1),
    });
    
    let itemY = boxY - 38;
    for (const item of phase.items) {
      page.drawText(`• ${item}`, {
        x: boxX + 8,
        y: itemY,
        size: 8,
        font: font,
        color: rgb(0.2, 0.2, 0.2),
      });
      itemY -= 12;
    }
  }
  
  drawFooter(page, font, config);
  
  return pdfDoc.save();
}
