export type ApplicationSource =
  | "LinkedIn"
  | "Company Website"
  | "Indeed"
  | "Referral"
  | "Other";
export type EmploymentType = "remote" | "onsite" | "hybrid";
export type InterestLevel = 1 | 2 | 3 | 4 | 5;
export type ApplicationStatus =
  | "pending"
  | "interview"
  | "rejected"
  | "no_response"
  | "offer";

export interface JobApplication {
  _id?: string;
  userId: string;
  company: string;
  position: string;
  skills?: string;
  location: string;
  type: EmploymentType;
  status: ApplicationStatus;
  salary?: string;
  interest: InterestLevel;
  source: ApplicationSource;
  easyApply?: boolean;
  appliedDate: string;
}

export interface JobResponse {
  message: string;
  jobApplications?: JobApplication[];
  /** BE returns the entity under `jobApplication` (not `job`). */
  jobApplication?: JobApplication;
  success?: boolean;
}

export const APPLICATION_STATUSES: {
  value: ApplicationStatus | "all";
  label: string;
}[] = [
  { value: "all", label: "All Statuses" },
  { value: "pending", label: "Applied" },
  { value: "interview", label: "Interview" },
  { value: "offer", label: "Offer" },
  { value: "no_response", label: "No Response" },
  { value: "rejected", label: "Rejected" },
];

export const getStatusLabel = (status: ApplicationStatus): string =>
  APPLICATION_STATUSES.find((s) => s.value === status)?.label ??
  status.replace("_", " ");

export interface JobResponseGet {
  message: string;
  total: number;
  currentPage: number;
  totalPages: number;
  jobApplications: JobApplication[];
}

export interface JobRequestPayload
  extends Omit<JobApplication, "_id" | "userId"> {
  userId: string;
}
