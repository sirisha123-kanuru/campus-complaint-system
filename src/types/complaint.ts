export type UserRole = 'student' | 'staff' | 'admin';

export type AppView =
  | 'overview'
  | 'queue'
  | 'submit'
  | 'map'
  | 'analytics'
  | 'departments';

export type ComplaintStatus =
  | 'Open'
  | 'In Progress'
  | 'Escalated'
  | 'Resolved'
  | 'Closed';

export type ComplaintPriority = 'Low' | 'Medium' | 'High' | 'Urgent';

export type ComplaintCategory =
  | 'Hostel'
  | 'Food & Canteen'
  | 'Infrastructure'
  | 'Cleanliness'
  | 'Wi-Fi & Internet'
  | 'Academic'
  | 'Transport'
  | 'Safety & Security'
  | 'Administration'
  | 'Labs & Library';

export interface Department {
  id: string;
  name: string;
  lead: string;
  email: string;
  slaHours: number;
  categories: ComplaintCategory[];
  building: string;
}

export interface TimelineEntry {
  id: string;
  author: string;
  role: UserRole;
  timestamp: string;
  type: 'status' | 'comment' | 'internal' | 'assignment' | 'created' | 'escalation';
  message: string;
}

export interface Attachment {
  id: string;
  name: string;
  url: string;
  caption?: string;
}

export interface Complaint {
  id: string;
  title: string;
  description: string;
  category: ComplaintCategory;
  departmentId: string;
  location: string;
  priority: ComplaintPriority;
  status: ComplaintStatus;
  submittedBy: string;
  studentId: string;
  studentEmail: string;
  isAnonymous: boolean;
  assignedTo: string;
  createdAt: string;
  updatedAt: string;
  slaDueAt: string;
  resolvedAt?: string;
  resolutionSummary?: string;
  upvotes: number;
  upvotedBy: string[];
  rating?: number;
  feedbackComment?: string;
  attachments: Attachment[];
  timeline: TimelineEntry[];
}

export interface StudentProfile {
  name: string;
  id: string;
  email: string;
}

export interface ComplaintFilters {
  search: string;
  status: ComplaintStatus | 'All';
  category: ComplaintCategory | 'All';
  priority: ComplaintPriority | 'All';
  departmentId: string | 'All';
  sortBy: 'newest' | 'oldest' | 'upvotes' | 'sla' | 'priority';
  onlyMyReports: boolean;
}

export const SLA_HOURS_BY_PRIORITY: Record<ComplaintPriority, number> = {
  Urgent: 6,
  High: 24,
  Medium: 72,
  Low: 120,
};

export const PRIORITY_RANK: Record<ComplaintPriority, number> = {
  Urgent: 4,
  High: 3,
  Medium: 2,
  Low: 1,
};

export const ALL_CATEGORIES: ComplaintCategory[] = [
  'Hostel',
  'Food & Canteen',
  'Infrastructure',
  'Cleanliness',
  'Wi-Fi & Internet',
  'Academic',
  'Transport',
  'Safety & Security',
  'Administration',
  'Labs & Library',
];

export const CATEGORY_COMMON_ISSUES: Record<ComplaintCategory, string[]> = {
  Hostel: ['Poor room maintenance', 'Overcrowding', 'Water shortage'],
  'Food & Canteen': ['Bad food quality', 'Unhygienic food', 'High prices'],
  Infrastructure: ['Broken desks', 'Damaged classrooms', 'Faulty fans'],
  Cleanliness: ['Dirty washrooms', 'Overflowing dustbins', 'Poor sanitation'],
  'Wi-Fi & Internet': ['Slow internet', 'No connectivity in classrooms'],
  Academic: ['Internal marks issues', 'Syllabus not completed', 'Faculty concerns'],
  Transport: ['Late college buses', 'Overcrowding', 'Unsafe transport'],
  'Safety & Security': ['Poor lighting', 'Unauthorized entry', 'Harassment'],
  Administration: ['Delayed certificates', 'ID cards', 'Fee-related issues'],
  'Labs & Library': ['Broken equipment', 'Outdated books', 'Insufficient computers'],
};

export const ALL_STATUSES: ComplaintStatus[] = [
  'Open',
  'In Progress',
  'Escalated',
  'Resolved',
  'Closed',
];

export const ALL_PRIORITIES: ComplaintPriority[] = [
  'Urgent',
  'High',
  'Medium',
  'Low',
];

export const CURRENT_STUDENT = {
  name: 'Kanuru Sirisha',
  id: '21CSE0482',
  email: 'sirisha.kanuru@campus.edu',
};
