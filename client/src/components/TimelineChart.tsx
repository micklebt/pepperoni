import { useMemo, useState } from "react";
import { format, differenceInDays } from "date-fns";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
  ReferenceLine,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { BarChart3, List, Calendar, CheckCircle, AlertCircle } from "lucide-react";

export interface TimelineMilestone {
  name: string;
  date: Date;
  offsetDays: number;
  color: string;
  isRequired: boolean;
}

export interface TimelineProps {
  deliveryDate: Date;
  milestones: TimelineMilestone[];
  title?: string;
}

interface ChartDataItem {
  name: string;
  start: number;
  duration: number;
  color: string;
  date: Date;
  offsetDays: number;
  isRequired: boolean;
}

function CustomTooltip({ active, payload }: any) {
  if (!active || !payload || !payload.length) {
    return null;
  }

  const data = payload[0]?.payload as ChartDataItem;
  if (!data) return null;

  return (
    <div className="rounded-lg border bg-background px-3 py-2 shadow-lg">
      <p className="font-medium text-sm">{data.name}</p>
      <p className="text-xs text-muted-foreground mt-1">
        <Calendar className="w-3 h-3 inline mr-1" />
        {format(data.date, "MMM d, yyyy")}
      </p>
      <p className="text-xs text-muted-foreground">
        {data.offsetDays === 0 ? "Delivery Day" : `${Math.abs(data.offsetDays)} days before delivery`}
      </p>
      {data.isRequired && (
        <Badge variant="outline" className="mt-1 text-xs">Required</Badge>
      )}
    </div>
  );
}

function TimelineChartView({ 
  deliveryDate, 
  milestones, 
  chartData, 
  maxOffset 
}: { 
  deliveryDate: Date;
  milestones: TimelineMilestone[];
  chartData: ChartDataItem[];
  maxOffset: number;
}) {
  // Sort from earliest to latest (Campaign Start at top, Delivery Date at bottom)
  // offsetDays: negative = before delivery, positive = after delivery
  // Ascending sort puts most negative (earliest) first
  const sortedData = useMemo(() => {
    return [...chartData].sort((a, b) => a.offsetDays - b.offsetDays);
  }, [chartData]);

  return (
    <div className="w-full h-[400px]" data-testid="timeline-chart">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={sortedData}
          layout="vertical"
          margin={{ top: 20, right: 30, left: 120, bottom: 20 }}
        >
          <XAxis
            type="number"
            domain={[0, maxOffset]}
            tickFormatter={(value) => {
              if (value === 0) return "Delivery";
              return `-${value}d`;
            }}
            axisLine={{ stroke: "hsl(var(--border))" }}
            tickLine={{ stroke: "hsl(var(--border))" }}
            tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }}
          />
          <YAxis
            type="category"
            dataKey="name"
            width={110}
            axisLine={{ stroke: "hsl(var(--border))" }}
            tickLine={false}
            tick={{ fill: "hsl(var(--foreground))", fontSize: 12 }}
          />
          <Tooltip content={<CustomTooltip />} cursor={{ fill: "hsl(var(--muted) / 0.3)" }} />
          <ReferenceLine
            x={0}
            stroke="hsl(var(--primary))"
            strokeWidth={2}
            strokeDasharray="5 5"
            label={{
              value: format(deliveryDate, "MMM d"),
              position: "top",
              fill: "hsl(var(--primary))",
              fontSize: 12,
            }}
          />
          <Bar
            dataKey="duration"
            radius={[0, 4, 4, 0]}
            barSize={24}
          >
            {sortedData.map((entry, index) => (
              <Cell
                key={`cell-${index}`}
                fill={entry.color}
                data-testid={`milestone-bar-${index}`}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function TimelineTableView({ 
  deliveryDate, 
  milestones 
}: { 
  deliveryDate: Date;
  milestones: TimelineMilestone[];
}) {
  // Sort from earliest to latest (Campaign Start at top, Delivery Date at bottom)
  // offsetDays: negative = before delivery, positive = after delivery
  // Ascending sort puts most negative (earliest) first
  const sortedMilestones = useMemo(() => {
    return [...milestones].sort((a, b) => a.offsetDays - b.offsetDays);
  }, [milestones]);

  const today = new Date();

  return (
    <div data-testid="timeline-table">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Milestone</TableHead>
            <TableHead>Date</TableHead>
            <TableHead className="text-center">Days Before Delivery</TableHead>
            <TableHead className="text-center">Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {sortedMilestones.map((milestone, index) => {
            const isPast = milestone.date < today;
            const isToday = differenceInDays(milestone.date, today) === 0;
            
            return (
              <TableRow key={index} data-testid={`milestone-row-${index}`}>
                <TableCell className="font-medium">
                  <div className="flex items-center gap-2">
                    <div
                      className="w-3 h-3 rounded-sm flex-shrink-0"
                      style={{ backgroundColor: milestone.color }}
                    />
                    <span>{milestone.name}</span>
                    {milestone.isRequired && (
                      <Badge variant="outline" className="text-xs">Required</Badge>
                    )}
                  </div>
                </TableCell>
                <TableCell>
                  <span className="text-sm">
                    {format(milestone.date, "MMM d, yyyy")}
                  </span>
                </TableCell>
                <TableCell className="text-center">
                  <Badge variant="secondary">
                    {milestone.offsetDays === 0 ? "Delivery Day" : `-${milestone.offsetDays} days`}
                  </Badge>
                </TableCell>
                <TableCell className="text-center">
                  {isPast ? (
                    <div className="flex items-center justify-center gap-1 text-green-600 dark:text-green-400">
                      <CheckCircle className="w-4 h-4" />
                      <span className="text-xs">Passed</span>
                    </div>
                  ) : isToday ? (
                    <div className="flex items-center justify-center gap-1 text-orange-600 dark:text-orange-400">
                      <AlertCircle className="w-4 h-4" />
                      <span className="text-xs">Today</span>
                    </div>
                  ) : (
                    <span className="text-xs text-muted-foreground">Upcoming</span>
                  )}
                </TableCell>
              </TableRow>
            );
          })}
          <TableRow className="bg-muted/50">
            <TableCell className="font-medium">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-primary" />
                <span className="font-semibold">Delivery Date</span>
              </div>
            </TableCell>
            <TableCell>
              <span className="text-sm font-semibold">
                {format(deliveryDate, "MMM d, yyyy")}
              </span>
            </TableCell>
            <TableCell className="text-center">
              <Badge>Day 0</Badge>
            </TableCell>
            <TableCell className="text-center">
              {deliveryDate < today ? (
                <div className="flex items-center justify-center gap-1 text-green-600 dark:text-green-400">
                  <CheckCircle className="w-4 h-4" />
                  <span className="text-xs">Delivered</span>
                </div>
              ) : (
                <span className="text-xs text-muted-foreground">Scheduled</span>
              )}
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </div>
  );
}

export function TimelineChart({ deliveryDate, milestones, title }: TimelineProps) {
  const [viewMode, setViewMode] = useState<"chart" | "table">("chart");

  const { chartData, maxOffset } = useMemo(() => {
    const data: ChartDataItem[] = milestones.map((milestone) => ({
      name: milestone.name,
      start: 0,
      duration: milestone.offsetDays,
      color: milestone.color,
      date: milestone.date,
      offsetDays: milestone.offsetDays,
      isRequired: milestone.isRequired,
    }));

    const max = Math.max(...milestones.map((m) => m.offsetDays), 1);
    
    return { chartData: data, maxOffset: max + 2 };
  }, [milestones]);

  const legendItems = useMemo(() => {
    const uniqueColors = new Map<string, { color: string; name: string }>();
    milestones.forEach((m) => {
      if (!uniqueColors.has(m.color)) {
        uniqueColors.set(m.color, { color: m.color, name: m.name });
      }
    });
    return Array.from(uniqueColors.values());
  }, [milestones]);

  if (milestones.length === 0) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center h-[200px] text-muted-foreground">
          No milestones to display
        </CardContent>
      </Card>
    );
  }

  return (
    <Card data-testid="timeline-container">
      <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-4">
        <div>
          <CardTitle className="text-lg font-medium">
            {title || "Campaign Timeline"}
          </CardTitle>
          <p className="text-sm text-muted-foreground mt-1">
            Delivery: {format(deliveryDate, "MMMM d, yyyy")}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant={viewMode === "chart" ? "default" : "outline"}
            size="sm"
            onClick={() => setViewMode("chart")}
            data-testid="button-view-chart"
          >
            <BarChart3 className="w-4 h-4 mr-2" />
            Chart
          </Button>
          <Button
            variant={viewMode === "table" ? "default" : "outline"}
            size="sm"
            onClick={() => setViewMode("table")}
            data-testid="button-view-table"
          >
            <List className="w-4 h-4 mr-2" />
            Table
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {viewMode === "chart" ? (
          <>
            <TimelineChartView
              deliveryDate={deliveryDate}
              milestones={milestones}
              chartData={chartData}
              maxOffset={maxOffset}
            />
            <div
              className="flex flex-wrap items-center gap-4 mt-4 pt-4 border-t"
              data-testid="timeline-legend"
            >
              {legendItems.slice(0, 6).map((item, index) => (
                <div key={index} className="flex items-center gap-2">
                  <div
                    className="w-3 h-3 rounded-sm"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="text-sm text-muted-foreground">{item.name}</span>
                </div>
              ))}
              {legendItems.length > 6 && (
                <span className="text-sm text-muted-foreground">
                  +{legendItems.length - 6} more
                </span>
              )}
            </div>
          </>
        ) : (
          <TimelineTableView deliveryDate={deliveryDate} milestones={milestones} />
        )}
      </CardContent>
    </Card>
  );
}

export default TimelineChart;
