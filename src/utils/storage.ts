import { Complaint, ComplaintCategory, CURRENT_STUDENT, StudentProfile } from '../types/complaint';
import { DEPARTMENTS } from '../data/seedComplaints';

const THEME_KEY = 'campusdesk_theme_v1';
const PROFILE_KEY = 'campusdesk_student_profile_v1';
const VOTER_KEY = 'campusdesk_voter_id_v1';

export function getOrCreateVoterId(): string {
  try {
    const existing = localStorage.getItem(VOTER_KEY);
    if (existing) return existing;
    const generated = `voter-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    localStorage.setItem(VOTER_KEY, generated);
    return generated;
  } catch {
    return 'voter-session';
  }
}

export function loadStudentProfile(): StudentProfile {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) return { ...CURRENT_STUDENT };
    const parsed = JSON.parse(raw) as Partial<StudentProfile>;
    if (parsed.name && parsed.id && parsed.email) {
      return {
        name: String(parsed.name),
        id: String(parsed.id),
        email: String(parsed.email),
      };
    }
    return { ...CURRENT_STUDENT };
  } catch {
    return { ...CURRENT_STUDENT };
  }
}

export function saveStudentProfile(profile: StudentProfile): void {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage write errors
  }
}

export function loadTheme(): 'light' | 'dark' {
  try {
    const stored = localStorage.getItem(THEME_KEY);
    if (stored === 'dark' || stored === 'light') return stored;
    return 'light';
  } catch {
    return 'light';
  }
}

export function saveTheme(theme: 'light' | 'dark'): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Ignore storage write errors
  }
}

export function getDepartmentForCategory(category: ComplaintCategory): string {
  const found = DEPARTMENTS.find((d) => d.categories.includes(category));
  return found ? found.id : 'facilities';
}

export function getDepartmentName(departmentId: string): string {
  return DEPARTMENTS.find((d) => d.id === departmentId)?.name ?? 'General Operations';
}

export interface SlaInfo {
  label: string;
  state: 'met' | 'overdue' | 'due-soon' | 'on-track';
  hoursDelta: number;
}

export function getSlaInfo(complaint: Complaint): SlaInfo {
  if (complaint.status === 'Resolved' || complaint.status === 'Closed') {
    const due = new Date(complaint.slaDueAt).getTime();
    const resolved = complaint.resolvedAt
      ? new Date(complaint.resolvedAt).getTime()
      : new Date(complaint.updatedAt).getTime();
    const diffHours = Math.round((due - resolved) / 3600000);
    return {
      label: diffHours >= 0 ? 'SLA met' : `Met ${Math.abs(diffHours)}h late`,
      state: diffHours >= 0 ? 'met' : 'overdue',
      hoursDelta: diffHours,
    };
  }

  const remainingMs = new Date(complaint.slaDueAt).getTime() - Date.now();
  const remainingHours = Math.round(remainingMs / 3600000);

  if (remainingHours < 0) {
    return {
      label: `Overdue by ${Math.abs(remainingHours)}h`,
      state: 'overdue',
      hoursDelta: remainingHours,
    };
  }

  if (remainingHours <= 12) {
    return {
      label: `Due in ${Math.max(1, remainingHours)}h`,
      state: 'due-soon',
      hoursDelta: remainingHours,
    };
  }

  const days = Math.floor(remainingHours / 24);
  const hours = remainingHours % 24;
  return {
    label: days > 0 ? `${days}d ${hours}h left` : `${remainingHours}h left`,
    state: 'on-track',
    hoursDelta: remainingHours,
  };
}

export function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

export function formatAbsoluteDate(iso: string): string {
  return new Date(iso).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function findPossibleDuplicates(
  title: string,
  location: string,
  existing: Complaint[]
): Complaint[] {
  const text = `${title} ${location}`.toLowerCase().trim();
  if (text.length < 5) return [];

  const stopWords = new Set(['the', 'and', 'for', 'with', 'not', 'from', 'near', 'room', 'block', 'floor', 'hall', 'this', 'that']);
  const tokens = text
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3 && !stopWords.has(w));

  if (tokens.length === 0) return [];

  return existing
    .filter((c) => c.status !== 'Closed' && c.status !== 'Resolved')
    .map((c) => {
      const hay = `${c.title} ${c.location} ${c.category}`.toLowerCase();
      const score = tokens.reduce((acc, t) => (hay.includes(t) ? acc + 1 : acc), 0);
      return { complaint: c, score };
    })
    .filter((x) => x.score >= 2)
    .sort((a, b) => b.score - a.score)
    .slice(0, 2)
    .map((x) => x.complaint);
}

export function exportComplaintsCsv(complaints: Complaint[]): void {
  const headers = [
    'Ticket ID',
    'Title',
    'Category',
    'Department',
    'Location',
    'Priority',
    'Status',
    'Submitted By',
    'Assigned To',
    'Upvotes',
    'SLA Status',
    'Created At',
    'Resolved At',
  ];

  const escapeCsv = (val: string | number | undefined) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = complaints.map((c) => [
    c.id,
    c.title,
    c.category,
    getDepartmentName(c.departmentId),
    c.location,
    c.priority,
    c.status,
    c.isAnonymous ? 'Anonymous' : c.submittedBy,
    c.assignedTo,
    c.upvotes,
    getSlaInfo(c).label,
    formatAbsoluteDate(c.createdAt),
    c.resolvedAt ? formatAbsoluteDate(c.resolvedAt) : '',
  ]);

  const csv = [headers, ...rows].map((row) => row.map(escapeCsv).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `campusdesk-complaints-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportComplaintsJson(complaints: Complaint[]): void {
  const blob = new Blob([JSON.stringify(complaints, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `campusdesk-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
