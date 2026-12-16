export interface PortfolioAdminStats {
  totalUniqueVisitors: number;
  totalVisitPings: number;
  todayVisitors: number;
  weekVisitors: number;
  totalMessages: number;
  unreadMessages: number;
  todayMessages: number;
  ownerVisits: number;
}

export interface PortfolioVisitorRow {
  _id: string;
  visitorId: string;
  firstSeenAt: string;
  lastSeenAt: string;
  visitCount: number;
  isOwner: boolean;
  referrer: string;
  userAgent: string;
}

export interface PortfolioMessageRow {
  _id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  referrer: string;
  visitorId: string;
  read: boolean;
  readAt: string | null;
  createdAt: string;
}

export interface PortfolioVisitorsResult {
  visitors: PortfolioVisitorRow[];
  total: number;
  page: number;
  limit: number;
}

export interface PortfolioMessagesResult {
  messages: PortfolioMessageRow[];
  total: number;
  page: number;
  limit: number;
  unreadCount: number;
}

export type MessageReadFilter = "all" | "read" | "unread";
