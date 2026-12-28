import {
  Attachment,
  Complaint,
  ComplaintCategory,
  ComplaintPriority,
  ComplaintStatus,
  UserRole,
} from '../types/complaint';

async function parseJsonOrThrow<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const err = (await res.json()) as { error?: string };
      if (err.error) message = err.error;
    } catch {
      // Fallback to status text
    }
    throw new Error(message);
  }
  return (await res.json()) as T;
}

export async function fetchComplaints(): Promise<{
  complaints: Complaint[];
  connectedClients: number;
}> {
  const res = await fetch('/api/complaints', { cache: 'no-store' });
  return parseJsonOrThrow(res);
}

export interface CreateComplaintPayload {
  title: string;
  description: string;
  category: ComplaintCategory;
  location: string;
  priority: ComplaintPriority;
  isAnonymous: boolean;
  submittedBy: string;
  studentId: string;
  studentEmail: string;
  voterId: string;
  attachments: Attachment[];
}

export async function createComplaintApi(
  payload: CreateComplaintPayload
): Promise<Complaint> {
  const res = await fetch('/api/complaints', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(res);
}

export interface PatchComplaintPayload {
  status?: ComplaintStatus;
  priority?: ComplaintPriority;
  departmentId?: string;
  assignedTo?: string;
  resolutionSummary?: string;
  actor: string;
  role: UserRole;
}

export async function patchComplaintApi(
  id: string,
  payload: PatchComplaintPayload
): Promise<Complaint> {
  const res = await fetch(`/api/complaints/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(res);
}

export async function toggleUpvoteApi(
  id: string,
  voterId: string
): Promise<Complaint> {
  const res = await fetch(`/api/complaints/${encodeURIComponent(id)}/upvote`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ voterId }),
  });
  return parseJsonOrThrow(res);
}

export async function addCommentApi(
  id: string,
  payload: { message: string; author: string; role: UserRole; isInternal: boolean }
): Promise<Complaint> {
  const res = await fetch(`/api/complaints/${encodeURIComponent(id)}/comments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(res);
}

export async function submitFeedbackApi(
  id: string,
  payload: { rating: number; comment: string; author: string }
): Promise<Complaint> {
  const res = await fetch(`/api/complaints/${encodeURIComponent(id)}/feedback`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(res);
}

export async function deleteComplaintApi(id: string): Promise<void> {
  const res = await fetch(`/api/complaints/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  if (!res.ok) throw new Error(`Failed to delete complaint (${res.status})`);
}

export async function bulkUpdateStatusApi(
  ids: string[],
  status: ComplaintStatus,
  actor: string,
  role: UserRole
): Promise<void> {
  const res = await fetch('/api/complaints/bulk-status', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ids, status, actor, role }),
  });
  await parseJsonOrThrow(res);
}

export async function bulkDeleteApi(ids: string[]): Promise<void> {
  const res = await fetch('/api/complaints/bulk-delete', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ids }),
  });
  await parseJsonOrThrow(res);
}

export async function importComplaintsApi(
  complaints: Complaint[]
): Promise<{ complaints: Complaint[] }> {
  const res = await fetch('/api/complaints/import', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ complaints }),
  });
  return parseJsonOrThrow(res);
}

export async function clearAllComplaintsApi(): Promise<void> {
  const res = await fetch('/api/complaints', { method: 'DELETE' });
  if (!res.ok) throw new Error(`Failed to clear complaints (${res.status})`);
}
