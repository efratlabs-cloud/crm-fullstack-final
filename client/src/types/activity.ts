export type ActivityType = "meeting" | "task";
export type ActivityStatus = "open" | "completed" | "cancelled";

export interface ActivityRelation {
  _id: string;
  name?: string;
  phone?: string;
  email?: string;
  serviceType?: string;
}

export interface Activity {
  _id: string;
  type: ActivityType;
  title: string;
  date: string;
  time: string;
  lead?: ActivityRelation | string | null;
  customer?: ActivityRelation | string | null;
  meetingNumber?: number;
  notes: string;
  status: ActivityStatus;
}

export interface LeadOption extends ActivityRelation {
  status?: string;
}

export type CustomerOption = ActivityRelation;

export interface ActivityInput {
  type: ActivityType;
  meetingNumber?: number;
  title: string;
  date: string;
  time: string;
  lead?: string;
  customer?: string;
  notes?: string;
}
