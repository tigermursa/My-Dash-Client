export interface WeeklyReviewRecord {
  weekStart: string;
  accomplished: string;
  improve: string;
  focusNext: string;
  goalTaskIds: string[];
  /** Titles/status captured at save time — survive retention cleanup. */
  goalSnapshots: Array<{ taskId: string; text: string; isCompleted: boolean }>;
}

export interface GoalCandidate {
  id: string;
  text: string;
  period: string;
  important: boolean;
  isCompleted: boolean;
}

export interface WeeklySummary {
  weekStart: string;
  weekEnd: string;
  productivity: {
    createdInWeek: number;
    completedInWeek: number;
    pendingFromWeek: number;
    overdue: number | null;
    completionRatePercent: number | null;
    completionDataIncomplete: boolean;
  };
  financial: {
    available: boolean;
    reason: string;
    bankActivity: {
      depositsMinor: number;
      withdrawalsMinor: number;
      netMinor: number;
      transactionCount: number;
    };
  };
  skills: {
    currentlyLearning: Array<{ skillName: string; level: string }>;
    completedThisWeek: string[];
    upcomingDeadlines: Array<{ skillName: string; targetDate: string }>;
  };
  wellness: {
    screenTime: {
      recordedDays: number;
      totalMinutes: number;
      averageMinutes: number | null;
    };
    salah: {
      enabled: boolean;
      prayed: number;
      missed: number;
      completionPercent: number | null;
      hasRecords: boolean;
    };
  };
}

export interface WeeklyReviewData {
  weekStart: string;
  weekEnd: string;
  currentWeekStart: string;
  review: WeeklyReviewRecord | null;
  summary: WeeklySummary;
  goalCandidates: GoalCandidate[];
}

export interface SaveWeeklyReviewInput {
  accomplished: string;
  improve: string;
  focusNext: string;
  goalTaskIds: string[];
}
