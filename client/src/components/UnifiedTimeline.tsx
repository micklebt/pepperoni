import { useMemo, useRef, useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { format, differenceInDays, addDays, startOfDay, endOfDay } from "date-fns";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  Calendar, 
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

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

export function UnifiedTimeline() {
  const containerRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [dayWidth, setDayWidth] = useState(40);
  const [scrollToToday, setScrollToToday] = useState(true);

  const { data, isLoading, error } = useQuery<TimelineData>({
    queryKey: ["/api/timeline/campaigns"],
  });

  const today = useMemo(() => startOfDay(new Date()), []);

  const { dateRange, campaigns, totalDays } = useMemo(() => {
    if (!data?.campaigns.length) {
      return { 
        dateRange: { start: today, end: addDays(today, 60) }, 
        campaigns: [],
        totalDays: 60 
      };
    }

    let minDate = new Date(today);
    let maxDate = new Date(today);

    data.campaigns.forEach(campaign => {
      campaign.milestones.forEach(milestone => {
        const date = new Date(milestone.date);
        if (date < minDate) minDate = new Date(date);
        if (date > maxDate) maxDate = new Date(date);
      });
    });

    minDate = addDays(startOfDay(minDate), -7);
    maxDate = addDays(endOfDay(maxDate), 14);

    const totalDays = differenceInDays(maxDate, minDate) + 1;

    return {
      dateRange: { start: minDate, end: maxDate },
      campaigns: data.campaigns,
      totalDays,
    };
  }, [data, today]);

  useEffect(() => {
    if (scrollToToday && scrollRef.current && dateRange.start) {
      const daysFromStart = differenceInDays(today, dateRange.start);
      const scrollPosition = Math.max(0, (daysFromStart * dayWidth) - 200);
      scrollRef.current.scrollLeft = scrollPosition;
      setScrollToToday(false);
    }
  }, [dateRange.start, dayWidth, today, scrollToToday]);

  const dateHeaders = useMemo(() => {
    const headers: { date: Date; label: string; isToday: boolean; isWeekStart: boolean }[] = [];
    for (let i = 0; i < totalDays; i++) {
      const date = addDays(dateRange.start, i);
      const isToday = differenceInDays(date, today) === 0;
      const isWeekStart = date.getDay() === 0;
      headers.push({
        date,
        label: format(date, "d"),
        isToday,
        isWeekStart,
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
      <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-4 border-b">
        <div>
          <CardTitle className="text-lg font-medium">
            All Campaigns Timeline
          </CardTitle>
          <p className="text-sm text-muted-foreground mt-1">
            {campaigns.length} active campaigns
          </p>
        </div>
        <div className="flex items-center gap-2">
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
            <div className="overflow-hidden">
              {campaigns.map((campaign, index) => (
                <div
                  key={campaign.id}
                  className={`flex items-center gap-2 px-3 border-b ${
                    index % 2 === 0 ? "bg-background" : "bg-muted/20"
                  }`}
                  style={{ height: ROW_HEIGHT }}
                  data-testid={`campaign-row-${campaign.id}`}
                >
                  <div className="flex-1 min-w-0">
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <p className="font-medium text-sm truncate cursor-default">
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
          </div>

          <div 
            className="flex-1 overflow-x-auto" 
            ref={scrollRef}
            style={{ scrollBehavior: "smooth" }}
          >
            <div 
              className="relative"
              style={{ width: totalDays * dayWidth }}
            >
              <div 
                className="sticky top-0 bg-background z-10 border-b"
                style={{ height: HEADER_HEIGHT }}
              >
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
                <div className="flex">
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
                        <span className="text-[10px] text-muted-foreground">
                          {format(header.date, "EEE")}
                        </span>
                        <span>{header.label}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="relative">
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
    </Card>
  );
}

export default UnifiedTimeline;
