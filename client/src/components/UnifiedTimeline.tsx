import { useMemo, useRef, useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { format, differenceInDays, addDays, startOfDay, endOfDay, startOfWeek, endOfWeek, startOfMonth, endOfMonth, startOfYear, endOfYear, addWeeks, addMonths, addYears, subWeeks, subMonths, subYears } from "date-fns";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  Calendar, 
  ZoomIn,
  ZoomOut,
  ChevronLeft,
  ChevronRight,
  Info,
} from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

interface TimelineMilestone {
  id: string;
  type: string;
  label: string;
  date: string;
  offsetDays: number;
  color: string;
  isRequired: boolean;
}

interface TimelineCampaign {
  id: string;
  name: string;
  status: string;
  organizationName: string;
  deliveryDate: string;
  milestones: TimelineMilestone[];
}

interface TimelineData {
  campaigns: TimelineCampaign[];
  today: string;
}

const CAMPAIGN_STATUS_COLORS: Record<string, string> = {
  pending: "#94a3b8",
  active: "#3b82f6",
  collecting: "#8b5cf6",
  submitted: "#f59e0b",
  production: "#f97316",
  scheduled: "#06b6d4",
  delivered: "#22c55e",
  completed: "#10b981",
};

const DEFAULT_STATUS_COLOR = "#64748b";

function getStatusColor(status: string): string {
  return CAMPAIGN_STATUS_COLORS[status] || DEFAULT_STATUS_COLOR;
}

const DAY_WIDTH_OPTIONS = [20, 30, 40, 60, 80];

type ViewMode = "week" | "month" | "year" | "all";

export function UnifiedTimeline() {
  const containerRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [dayWidth, setDayWidth] = useState(40);
  const [scrollToToday, setScrollToToday] = useState(true);
  const [viewMode, setViewMode] = useState<ViewMode>("month");
  const [viewDate, setViewDate] = useState(() => startOfDay(new Date()));
  const [selectedCampaign, setSelectedCampaign] = useState<TimelineCampaign | null>(null);
  const [detailSheetOpen, setDetailSheetOpen] = useState(false);

  const { data, isLoading, error } = useQuery<TimelineData>({
    queryKey: ["/api/timeline/campaigns"],
  });

  const today = useMemo(() => startOfDay(new Date()), []);

  const sortedCampaigns = useMemo(() => {
    if (!data?.campaigns.length) return [];
    
    return [...data.campaigns].sort((a, b) => {
      const aDeliveryDate = a.deliveryDate ? new Date(a.deliveryDate).getTime() : Infinity;
      const bDeliveryDate = b.deliveryDate ? new Date(b.deliveryDate).getTime() : Infinity;
      return aDeliveryDate - bDeliveryDate;
    });
  }, [data]);

  const { dateRange, campaigns, totalDays } = useMemo(() => {
    if (!sortedCampaigns.length) {
      return { 
        dateRange: { start: today, end: addDays(today, 60) }, 
        campaigns: [],
        totalDays: 60 
      };
    }

    let minDate: Date;
    let maxDate: Date;

    if (viewMode === "all") {
      minDate = new Date(today);
      maxDate = new Date(today);
      
      sortedCampaigns.forEach(campaign => {
        campaign.milestones.forEach(milestone => {
          const date = new Date(milestone.date);
          if (date < minDate) minDate = new Date(date);
          if (date > maxDate) maxDate = new Date(date);
        });
      });
      
      minDate = addDays(startOfDay(minDate), -7);
      maxDate = addDays(endOfDay(maxDate), 14);
    } else if (viewMode === "week") {
      minDate = startOfWeek(viewDate, { weekStartsOn: 0 });
      maxDate = endOfWeek(viewDate, { weekStartsOn: 0 });
    } else if (viewMode === "month") {
      minDate = addDays(startOfMonth(viewDate), -3);
      maxDate = addDays(endOfMonth(viewDate), 3);
    } else {
      minDate = startOfYear(viewDate);
      maxDate = endOfYear(viewDate);
    }

    const totalDays = differenceInDays(maxDate, minDate) + 1;

    const filteredCampaigns = sortedCampaigns.filter(campaign => {
      if (viewMode === "all") return true;
      
      return campaign.milestones.some(milestone => {
        const milestoneDate = new Date(milestone.date);
        return milestoneDate >= minDate && milestoneDate <= maxDate;
      });
    });

    return {
      dateRange: { start: minDate, end: maxDate },
      campaigns: filteredCampaigns,
      totalDays,
    };
  }, [sortedCampaigns, today, viewMode, viewDate]);

  const handleNavigatePrev = () => {
    if (viewMode === "week") {
      setViewDate(subWeeks(viewDate, 1));
    } else if (viewMode === "month") {
      setViewDate(subMonths(viewDate, 1));
    } else if (viewMode === "year") {
      setViewDate(subYears(viewDate, 1));
    }
    setScrollToToday(false);
  };

  const handleNavigateNext = () => {
    if (viewMode === "week") {
      setViewDate(addWeeks(viewDate, 1));
    } else if (viewMode === "month") {
      setViewDate(addMonths(viewDate, 1));
    } else if (viewMode === "year") {
      setViewDate(addYears(viewDate, 1));
    }
    setScrollToToday(false);
  };

  const getViewLabel = () => {
    if (viewMode === "week") {
      return `Week of ${format(startOfWeek(viewDate, { weekStartsOn: 0 }), "MMM d, yyyy")}`;
    } else if (viewMode === "month") {
      return format(viewDate, "MMMM yyyy");
    } else if (viewMode === "year") {
      return format(viewDate, "yyyy");
    }
    return "All Campaigns";
  };

  const handleCampaignClick = (campaign: TimelineCampaign) => {
    setSelectedCampaign(campaign);
    setDetailSheetOpen(true);
  };

  useEffect(() => {
    if (scrollToToday && scrollRef.current && dateRange.start) {
      const daysFromStart = differenceInDays(today, dateRange.start);
      const scrollPosition = Math.max(0, (daysFromStart * dayWidth) - 200);
      scrollRef.current.scrollLeft = scrollPosition;
      setScrollToToday(false);
    }
  }, [dateRange.start, dayWidth, today, scrollToToday]);

  const dateHeaders = useMemo(() => {
    const headers: { date: Date; label: string; isToday: boolean; isWeekStart: boolean; isFirstOfMonth: boolean }[] = [];
    for (let i = 0; i < totalDays; i++) {
      const date = addDays(dateRange.start, i);
      const isToday = differenceInDays(date, today) === 0;
      const isWeekStart = date.getDay() === 0;
      const isFirstOfMonth = date.getDate() === 1;
      headers.push({
        date,
        label: format(date, "d"),
        isToday,
        isWeekStart,
        isFirstOfMonth,
      });
    }
    return headers;
  }, [dateRange.start, totalDays, today]);

  const monthHeaders = useMemo(() => {
    const months: { label: string; startIndex: number; width: number }[] = [];
    let currentMonth = "";
    let startIndex = 0;

    dateHeaders.forEach((header, index) => {
      const monthLabel = format(header.date, "MMMM yyyy");
      if (monthLabel !== currentMonth) {
        if (currentMonth) {
          months.push({
            label: currentMonth,
            startIndex,
            width: index - startIndex,
          });
        }
        currentMonth = monthLabel;
        startIndex = index;
      }
    });

    if (currentMonth) {
      months.push({
        label: currentMonth,
        startIndex,
        width: dateHeaders.length - startIndex,
      });
    }

    return months;
  }, [dateHeaders]);

  const handleZoomIn = () => {
    const currentIndex = DAY_WIDTH_OPTIONS.indexOf(dayWidth);
    if (currentIndex < DAY_WIDTH_OPTIONS.length - 1) {
      setDayWidth(DAY_WIDTH_OPTIONS[currentIndex + 1]);
    }
  };

  const handleZoomOut = () => {
    const currentIndex = DAY_WIDTH_OPTIONS.indexOf(dayWidth);
    if (currentIndex > 0) {
      setDayWidth(DAY_WIDTH_OPTIONS[currentIndex - 1]);
    }
  };

  const handleScrollToToday = () => {
    if (scrollRef.current) {
      const daysFromStart = differenceInDays(today, dateRange.start);
      const scrollPosition = Math.max(0, (daysFromStart * dayWidth) - 200);
      scrollRef.current.scrollTo({ left: scrollPosition, behavior: "smooth" });
    }
  };

  const todayPosition = useMemo(() => {
    return differenceInDays(today, dateRange.start) * dayWidth + (dayWidth / 2);
  }, [today, dateRange.start, dayWidth]);

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Campaign Timeline</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {[1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center h-[400px] text-muted-foreground">
          Failed to load timeline data
        </CardContent>
      </Card>
    );
  }

  if (!campaigns.length) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center h-[400px] text-muted-foreground">
          No campaigns with delivery dates found
        </CardContent>
      </Card>
    );
  }

  const ROW_HEIGHT = 48;
  const HEADER_HEIGHT = 80;
  const CAMPAIGN_LABEL_WIDTH = 220;

  return (
    <Card data-testid="unified-timeline" className="overflow-hidden">
      <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-4 border-b flex-wrap">
        <div>
          <CardTitle className="text-lg font-medium">
            All Campaigns Timeline
          </CardTitle>
          <p className="text-sm text-muted-foreground mt-1">
            {campaigns.length} campaigns • Sorted by delivery date
          </p>
        </div>
        
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-1 border rounded-md p-1">
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={handleNavigatePrev}
              disabled={viewMode === "all"}
              data-testid="button-nav-prev"
            >
              <ChevronLeft className="w-4 h-4" />
            </Button>
            <span className="text-sm font-medium px-2 min-w-[140px] text-center">
              {getViewLabel()}
            </span>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={handleNavigateNext}
              disabled={viewMode === "all"}
              data-testid="button-nav-next"
            >
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>

          <Select value={viewMode} onValueChange={(v) => { setViewMode(v as ViewMode); setViewDate(today); }}>
            <SelectTrigger className="w-[100px]" data-testid="select-view-mode">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="week">Week</SelectItem>
              <SelectItem value="month">Month</SelectItem>
              <SelectItem value="year">Year</SelectItem>
              <SelectItem value="all">All</SelectItem>
            </SelectContent>
          </Select>

          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="icon"
              onClick={handleZoomOut}
              disabled={dayWidth === DAY_WIDTH_OPTIONS[0]}
              data-testid="button-zoom-out"
            >
              <ZoomOut className="w-4 h-4" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              onClick={handleZoomIn}
              disabled={dayWidth === DAY_WIDTH_OPTIONS[DAY_WIDTH_OPTIONS.length - 1]}
              data-testid="button-zoom-in"
            >
              <ZoomIn className="w-4 h-4" />
            </Button>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={handleScrollToToday}
            data-testid="button-scroll-today"
          >
            <Calendar className="w-4 h-4 mr-2" />
            Today
          </Button>
        </div>
      </CardHeader>
      
      <CardContent className="p-0" ref={containerRef}>
        <div className="flex">
          <div 
            className="flex-shrink-0 border-r bg-muted/30"
            style={{ width: CAMPAIGN_LABEL_WIDTH }}
          >
            <div 
              className="border-b bg-muted/50 flex items-end px-3 pb-2 font-medium text-sm"
              style={{ height: HEADER_HEIGHT }}
            >
              Campaigns
            </div>
          </div>
          <div 
            className="flex-1 overflow-x-auto" 
            ref={scrollRef}
            style={{ scrollBehavior: "smooth" }}
          >
            <div style={{ width: totalDays * dayWidth }}>
              <div className="flex border-b">
                {monthHeaders.map((month, index) => (
                  <div
                    key={index}
                    className="border-r bg-muted/50 flex items-center justify-center font-medium text-sm"
                    style={{ 
                      width: month.width * dayWidth,
                      height: 32,
                    }}
                  >
                    {month.label}
                  </div>
                ))}
              </div>
              <div className="flex border-b">
                {dateHeaders.map((header, index) => (
                  <div
                    key={index}
                    className={`flex items-center justify-center text-xs border-r ${
                      header.isToday 
                        ? "bg-primary text-primary-foreground font-bold" 
                        : header.isWeekStart 
                          ? "bg-muted/50" 
                          : ""
                    }`}
                    style={{ 
                      width: dayWidth,
                      height: HEADER_HEIGHT - 32,
                    }}
                  >
                    <div className="flex flex-col items-center">
                      <span className={`text-[10px] ${header.isToday ? "text-primary-foreground" : "text-muted-foreground"}`}>
                        {format(header.date, "EEE")}
                      </span>
                      <span 
                        className={`${
                          header.isToday 
                            ? "" 
                            : header.isFirstOfMonth 
                              ? "text-primary font-bold" 
                              : "text-foreground"
                        }`}
                      >
                        {header.label}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
        
        <div 
          className="flex overflow-y-auto" 
          style={{ maxHeight: "calc(100vh - 360px)" }}
          data-testid="timeline-scroll-area"
        >
          <div 
            className="flex-shrink-0 border-r bg-muted/30"
            style={{ width: CAMPAIGN_LABEL_WIDTH }}
          >
            {campaigns.map((campaign, index) => (
              <div
                key={campaign.id}
                className={`flex items-center gap-2 px-3 border-b cursor-pointer hover-elevate ${
                  index % 2 === 0 ? "bg-background" : "bg-muted/20"
                }`}
                style={{ height: ROW_HEIGHT }}
                onClick={() => handleCampaignClick(campaign)}
                data-testid={`campaign-row-${campaign.id}`}
              >
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6 flex-shrink-0"
                  onClick={(e) => { e.stopPropagation(); handleCampaignClick(campaign); }}
                  data-testid={`button-drill-down-${campaign.id}`}
                >
                  <Info className="w-3.5 h-3.5" />
                </Button>
                <div className="flex-1 min-w-0">
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <p className="font-medium text-sm truncate cursor-pointer">
                        {campaign.organizationName}
                      </p>
                    </TooltipTrigger>
                    <TooltipContent>
                      <p>{campaign.organizationName}</p>
                      <p className="text-xs text-muted-foreground">{campaign.name}</p>
                    </TooltipContent>
                  </Tooltip>
                  <p className="text-xs text-muted-foreground truncate">
                    {campaign.name}
                  </p>
                </div>
                <Badge
                  variant="secondary"
                  className="text-xs flex-shrink-0"
                  style={{ 
                    backgroundColor: getStatusColor(campaign.status) + "20",
                    color: getStatusColor(campaign.status),
                  }}
                >
                  {campaign.status}
                </Badge>
              </div>
            ))}
          </div>

          <div 
            className="flex-1 overflow-x-auto"
            onScroll={(e) => {
              if (scrollRef.current) {
                scrollRef.current.scrollLeft = (e.target as HTMLDivElement).scrollLeft;
              }
            }}
          >
            <div 
              className="relative"
              style={{ width: totalDays * dayWidth }}
            >
                <div
                  className="absolute top-0 bottom-0 w-0.5 bg-red-500 z-20"
                  style={{ 
                    left: todayPosition,
                    height: campaigns.length * ROW_HEIGHT,
                  }}
                  data-testid="today-line"
                >
                  <div className="absolute -top-1 left-1/2 -translate-x-1/2 w-3 h-3 bg-red-500 rounded-full" />
                </div>

                {campaigns.map((campaign, rowIndex) => {
                  const sortedMilestones = [...campaign.milestones].sort(
                    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
                  );
                  
                  const firstMilestone = sortedMilestones[0];
                  const lastMilestone = sortedMilestones[sortedMilestones.length - 1];
                  
                  const ribbonStart = firstMilestone 
                    ? differenceInDays(new Date(firstMilestone.date), dateRange.start) * dayWidth + (dayWidth / 2)
                    : 0;
                  const ribbonWidth = (firstMilestone && lastMilestone)
                    ? differenceInDays(new Date(lastMilestone.date), new Date(firstMilestone.date)) * dayWidth
                    : 0;
                  
                  const statusColor = getStatusColor(campaign.status);
                  
                  return (
                    <div
                      key={campaign.id}
                      className={`relative border-b ${
                        rowIndex % 2 === 0 ? "bg-background" : "bg-muted/20"
                      }`}
                      style={{ height: ROW_HEIGHT }}
                    >
                      {campaign.milestones.length > 1 && (
                        <div
                          className="absolute top-1/2 -translate-y-1/2 rounded-md"
                          style={{
                            left: ribbonStart,
                            width: Math.max(ribbonWidth, 4),
                            height: 20,
                            background: `linear-gradient(90deg, ${statusColor}40 0%, ${statusColor}60 50%, ${statusColor}40 100%)`,
                            borderTop: `2px solid ${statusColor}`,
                            borderBottom: `2px solid ${statusColor}`,
                          }}
                          data-testid={`ribbon-${campaign.id}`}
                        />
                      )}

                      {campaign.milestones.map((milestone, milestoneIndex) => {
                        const milestoneDate = new Date(milestone.date);
                        const daysFromStart = differenceInDays(milestoneDate, dateRange.start);
                        const left = daysFromStart * dayWidth;
                        
                        const isDeliveryMilestone = milestone.type === "delivery_date" || milestone.type === "delivery_scheduled";
                        const isTargetDate = milestone.type === "order_deadline" || milestone.type === "cutoff_date" || milestone.type === "final_order_due";
                        
                        return (
                          <Tooltip key={milestone.id}>
                            <TooltipTrigger asChild>
                              <div
                                className="absolute top-1/2 -translate-y-1/2 cursor-pointer transition-transform hover:scale-125 z-10"
                                style={{ 
                                  left: left + (dayWidth / 2) - (isDeliveryMilestone ? 10 : 8),
                                }}
                                data-testid={`milestone-${campaign.id}-${milestoneIndex}`}
                              >
                                {isDeliveryMilestone ? (
                                  <div
                                    className="w-5 h-5 rounded-full border-3 border-white shadow-lg flex items-center justify-center"
                                    style={{ 
                                      backgroundColor: milestone.color,
                                      boxShadow: `0 0 0 2px ${milestone.color}, 0 2px 8px rgba(0,0,0,0.3)`,
                                    }}
                                  >
                                    <div className="w-2 h-2 rounded-full bg-white" />
                                  </div>
                                ) : isTargetDate ? (
                                  <div
                                    className="w-4 h-4 rotate-45 border-2 border-white shadow-md"
                                    style={{ 
                                      backgroundColor: milestone.color,
                                      boxShadow: `0 0 0 1px ${milestone.color}`,
                                    }}
                                  />
                                ) : (
                                  <div
                                    className="w-4 h-4 rounded-full border-2 border-white shadow-md"
                                    style={{ 
                                      backgroundColor: milestone.color,
                                    }}
                                  />
                                )}
                              </div>
                            </TooltipTrigger>
                            <TooltipContent side="top" className="z-50">
                              <div className="text-sm">
                                <p className="font-medium">{milestone.label}</p>
                                <p className="text-muted-foreground">
                                  {format(milestoneDate, "MMM d, yyyy")}
                                </p>
                                {milestone.offsetDays !== 0 && (
                                  <p className="text-xs text-muted-foreground">
                                    {milestone.offsetDays < 0 
                                      ? `${Math.abs(milestone.offsetDays)} days before delivery`
                                      : milestone.offsetDays > 0
                                        ? `${milestone.offsetDays} days after delivery`
                                        : "Delivery Day"}
                                  </p>
                                )}
                              </div>
                            </TooltipContent>
                          </Tooltip>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

        <div className="flex items-center gap-6 p-4 border-t bg-muted/30 flex-wrap">
          <span className="text-sm font-medium">Legend:</span>
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 rounded-full bg-red-500" />
            <span className="text-xs text-muted-foreground">Today</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-8 h-3 rounded-sm" style={{ background: "linear-gradient(90deg, #3b82f640 0%, #3b82f660 50%, #3b82f640 100%)", borderTop: "2px solid #3b82f6", borderBottom: "2px solid #3b82f6" }} />
            <span className="text-xs text-muted-foreground">Campaign Duration</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 rounded-full" style={{ backgroundColor: "#22c55e" }} />
            <span className="text-xs text-muted-foreground">Campaign Start</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 rotate-45" style={{ backgroundColor: "#f59e0b" }} />
            <span className="text-xs text-muted-foreground">Deadline (Target)</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 rounded-full" style={{ backgroundColor: "#8b5cf6" }} />
            <span className="text-xs text-muted-foreground">Production</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-4 h-4 rounded-full flex items-center justify-center" style={{ backgroundColor: "#dc2626", boxShadow: "0 0 0 2px #dc2626" }}>
              <div className="w-1.5 h-1.5 rounded-full bg-white" />
            </div>
            <span className="text-xs text-muted-foreground">Delivery</span>
          </div>
        </div>
      </CardContent>

      <Sheet open={detailSheetOpen} onOpenChange={setDetailSheetOpen}>
        <SheetContent className="w-[400px] sm:w-[540px] overflow-y-auto">
          <SheetHeader>
            <SheetTitle className="text-lg">Campaign Details</SheetTitle>
          </SheetHeader>
          
          {selectedCampaign && (
            <div className="mt-6 space-y-6">
              <div className="space-y-2">
                <h3 className="font-semibold text-base">{selectedCampaign.organizationName}</h3>
                <p className="text-sm text-muted-foreground">{selectedCampaign.name}</p>
                <Badge
                  variant="secondary"
                  style={{ 
                    backgroundColor: getStatusColor(selectedCampaign.status) + "20",
                    color: getStatusColor(selectedCampaign.status),
                  }}
                >
                  {selectedCampaign.status}
                </Badge>
              </div>

              <div className="space-y-3">
                <h4 className="font-medium text-sm text-muted-foreground uppercase tracking-wide">Key Dates</h4>
                <div className="space-y-2">
                  {selectedCampaign.deliveryDate && (
                    <div className="flex items-center justify-between py-2 border-b">
                      <span className="text-sm font-medium">Delivery Date</span>
                      <span className="text-sm">{format(new Date(selectedCampaign.deliveryDate), "MMM d, yyyy")}</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-3">
                <h4 className="font-medium text-sm text-muted-foreground uppercase tracking-wide">Milestones</h4>
                <div className="space-y-2">
                  {[...selectedCampaign.milestones]
                    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
                    .map((milestone) => (
                      <div key={milestone.id} className="flex items-center justify-between py-2 border-b">
                        <div className="flex items-center gap-2">
                          <div
                            className="w-3 h-3 rounded-full"
                            style={{ backgroundColor: milestone.color }}
                          />
                          <span className="text-sm font-medium">{milestone.label}</span>
                        </div>
                        <span className="text-sm text-muted-foreground">
                          {format(new Date(milestone.date), "MMM d, yyyy")}
                        </span>
                      </div>
                    ))}
                </div>
              </div>

              <div className="space-y-3">
                <h4 className="font-medium text-sm text-muted-foreground uppercase tracking-wide">Timeline Summary</h4>
                <div className="grid grid-cols-2 gap-4">
                  <div className="p-3 bg-muted/50 rounded-md">
                    <p className="text-xs text-muted-foreground">Total Duration</p>
                    <p className="text-lg font-semibold">
                      {selectedCampaign.milestones.length > 1
                        ? `${differenceInDays(
                            new Date(selectedCampaign.milestones[selectedCampaign.milestones.length - 1].date),
                            new Date(selectedCampaign.milestones[0].date)
                          )} days`
                        : "N/A"}
                    </p>
                  </div>
                  <div className="p-3 bg-muted/50 rounded-md">
                    <p className="text-xs text-muted-foreground">Milestones</p>
                    <p className="text-lg font-semibold">{selectedCampaign.milestones.length}</p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </Card>
  );
}

export default UnifiedTimeline;
