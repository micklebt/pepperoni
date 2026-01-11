import { sql } from "drizzle-orm";
import { pgTable, text, varchar } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;

// Workflow Step Types
export type FlowchartSymbol = 'terminal' | 'process' | 'decision' | 'data' | 'document' | 'connector';

export interface WorkflowStep {
  id: string;
  label: string;
  description?: string;
  symbol: FlowchartSymbol;
  nextSteps?: string[];
  yesPath?: string;
  noPath?: string;
}

export interface SwimLaneEntity {
  id: string;
  name: string;
  color: string;
  steps: WorkflowStep[];
}

export interface WorkflowData {
  title: string;
  description: string;
  flowchartSteps: WorkflowStep[];
  swimLanes: SwimLaneEntity[];
}
