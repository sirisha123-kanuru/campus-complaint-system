import express from 'express';
import type { Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createServer as createViteServer } from 'vite';

type UserRole = 'student' | 'staff' | 'admin';
type ComplaintStatus = 'Open' | 'In Progress' | 'Escalated' | 'Resolved' | 'Closed';
type ComplaintPriority = 'Low' | 'Medium' | 'High' | 'Urgent';
type ComplaintCategory =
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

interface DepartmentDef {
  id: string;
  name: string;
  lead: string;
  categories: ComplaintCategory[];
}

interface TimelineEntry {
  id: string;
  author: string;
  role: UserRole;
  timestamp: string;
  type: 'status' | 'comment' | 'internal' | 'assignment' | 'created' | 'escalation';
  message: string;
}

interface Attachment {
  id: string;
  name: string;
  url: string;
  caption?: string;
}

interface Complaint {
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

const DEPARTMENTS: DepartmentDef[] = [
  { id: 'hostel', name: 'Hostel Welfare Office', lead: 'Meera Krishnan', categories: ['Hostel'] },
  { id: 'canteen', name: 'Food & Mess Committee', lead: 'Lakshmi Prasad', categories: ['Food & Canteen'] },
  { id: 'facilities', name: 'Estates & Maintenance', lead: 'Ramesh Nair', categories: ['Infrastructure', 'Cleanliness'] },
  { id: 'it', name: 'IT & Network Services', lead: 'Vikram Deshmukh', categories: ['Wi-Fi & Internet'] },
  { id: 'academics', name: 'Academics, Labs & Library', lead: 'Dr. Aris Rahman', categories: ['Academic', 'Labs & Library'] },
  { id: 'admin', name: 'Administration & Accounts', lead: 'Priya Venkatesh', categories: ['Administration'] },
  { id: 'safety', name: 'Campus Safety & Transit', lead: 'Suresh Reddy', categories: ['Transport', 'Safety & Security'] },
];

const VALID_STATUSES = new Set<ComplaintStatus>(['Open', 'In Progress', 'Escalated', 'Resolved', 'Closed']);
const VALID_PRIORITIES = new Set<ComplaintPriority>(['Low', 'Medium', 'High', 'Urgent']);
const VALID_CATEGORIES = new Set<ComplaintCategory>([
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
]);
const VALID_ROLES = new Set<UserRole>(['student', 'staff', 'admin']);
const SLA_HOURS_BY_PRIORITY: Record<ComplaintPriority, number> = {
  Urgent: 6,
  High: 24,
  Medium: 72,
  Low: 120,
};

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DATA_FILE = path.resolve(DATA_DIR, 'complaints.json');

function ensureSafeDataPath(target: string): boolean {
  return target.startsWith(DATA_DIR + path.sep);
}

function loadStore(): Complaint[] {
  try {
    if (!ensureSafeDataPath(DATA_FILE) || !fs.existsSync(DATA_FILE)) {
      return [];
    }
    const raw = fs.readFileSync(DATA_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed as Complaint[];
  } catch {
    return [];
  }
}

function persistStore(items: Complaint[]): void {
  try {
    if (!ensureSafeDataPath(DATA_FILE)) return;
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpFile = path.resolve(DATA_DIR, 'complaints.json.tmp');
    if (!ensureSafeDataPath(tmpFile)) return;
    fs.writeFileSync(tmpFile, JSON.stringify(items, null, 2), 'utf-8');
    fs.renameSync(tmpFile, DATA_FILE);
  } catch (err) {
    console.error('Failed to persist complaints store:', err);
  }
}

function cleanText(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function isSafeAttachmentUrl(url: string): boolean {
  if (url.startsWith('/assets/') || url.startsWith('/src/assets/')) return true;
  if (/^data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(url)) {
    return url.length <= 2_500_000;
  }
  return false;
}

function sanitizeAttachments(raw: unknown): Attachment[] {
  if (!Array.isArray(raw)) return [];
  const safe: Attachment[] = [];
  for (const item of raw.slice(0, 3)) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const url = typeof obj.url === 'string' ? obj.url : '';
    if (!isSafeAttachmentUrl(url)) continue;
    safe.push({
      id: cleanText(obj.id, 64) || `att-${crypto.randomUUID()}`,
      name: cleanText(obj.name, 120) || 'evidence.jpg',
      url,
      caption: cleanText(obj.caption, 180) || undefined,
    });
  }
  return safe;
}

function getDeptForCategory(category: ComplaintCategory): DepartmentDef {
  return DEPARTMENTS.find((d) => d.categories.includes(category)) ?? DEPARTMENTS[1];
}

function getDeptById(id: string): DepartmentDef | undefined {
  return DEPARTMENTS.find((d) => d.id === id);
}

function nextTicketId(items: Complaint[]): string {
  const nums = items
    .map((c) => parseInt(c.id.replace(/\D/g, ''), 10))
    .filter((n) => !Number.isNaN(n));
  const next = nums.length > 0 ? Math.max(...nums) + 1 : 1001;
  return `CMP-${next}`;
}

function normalizeComplaintArray(raw: unknown): Complaint[] | null {
  if (!Array.isArray(raw)) return null;
  const result: Complaint[] = [];
  for (const entry of raw.slice(0, 500)) {
    if (!entry || typeof entry !== 'object') continue;
    const o = entry as Record<string, unknown>;
    const id = cleanText(o.id, 32);
    const title = cleanText(o.title, 200);
    if (!id || !title) continue;
    const category = VALID_CATEGORIES.has(o.category as ComplaintCategory)
      ? (o.category as ComplaintCategory)
      : 'Hostel';
    const priority = VALID_PRIORITIES.has(o.priority as ComplaintPriority)
      ? (o.priority as ComplaintPriority)
      : 'Medium';
    const status = VALID_STATUSES.has(o.status as ComplaintStatus)
      ? (o.status as ComplaintStatus)
      : 'Open';
    const dept = getDeptById(cleanText(o.departmentId, 32)) ?? getDeptForCategory(category);
    const nowIso = new Date().toISOString();
    const createdAt = typeof o.createdAt === 'string' && !Number.isNaN(Date.parse(o.createdAt))
      ? o.createdAt
      : nowIso;
    const updatedAt = typeof o.updatedAt === 'string' && !Number.isNaN(Date.parse(o.updatedAt))
      ? o.updatedAt
      : createdAt;
    const slaDueAt = typeof o.slaDueAt === 'string' && !Number.isNaN(Date.parse(o.slaDueAt))
      ? o.slaDueAt
      : new Date(Date.parse(createdAt) + SLA_HOURS_BY_PRIORITY[priority] * 3600 * 1000).toISOString();
    const upvotedBy = Array.isArray(o.upvotedBy)
      ? o.upvotedBy.filter((x): x is string => typeof x === 'string').slice(0, 500)
      : [];
    const upvotes = typeof o.upvotes === 'number' && Number.isFinite(o.upvotes)
      ? Math.max(upvotedBy.length, Math.floor(o.upvotes))
      : upvotedBy.length;
    const timeline: TimelineEntry[] = Array.isArray(o.timeline)
      ? o.timeline
          .filter((t): t is Record<string, unknown> => Boolean(t && typeof t === 'object'))
          .slice(0, 100)
          .map((t) => ({
            id: cleanText(t.id, 64) || `tl-${crypto.randomUUID()}`,
            author: cleanText(t.author, 80) || 'System',
            role: VALID_ROLES.has(t.role as UserRole) ? (t.role as UserRole) : 'student',
            timestamp: typeof t.timestamp === 'string' && !Number.isNaN(Date.parse(t.timestamp))
              ? t.timestamp
              : createdAt,
            type: (['status', 'comment', 'internal', 'assignment', 'created', 'escalation'].includes(String(t.type))
              ? t.type
              : 'comment') as TimelineEntry['type'],
            message: cleanText(t.message, 1000),
          }))
      : [];

    result.push({
      id,
      title,
      description: cleanText(o.description, 2000),
      category,
      departmentId: dept.id,
      location: cleanText(o.location, 200),
      priority,
      status,
      submittedBy: cleanText(o.submittedBy, 80) || 'Campus User',
      studentId: cleanText(o.studentId, 40) || 'STUDENT',
      studentEmail: cleanText(o.studentEmail, 120) || 'unknown@campus.edu',
      isAnonymous: Boolean(o.isAnonymous),
      assignedTo: cleanText(o.assignedTo, 80) || dept.lead,
      createdAt,
      updatedAt,
      slaDueAt,
      resolvedAt: typeof o.resolvedAt === 'string' ? o.resolvedAt : undefined,
      resolutionSummary: cleanText(o.resolutionSummary, 1000) || undefined,
      upvotes,
      upvotedBy,
      rating: typeof o.rating === 'number' && o.rating >= 1 && o.rating <= 5
        ? Math.round(o.rating)
        : undefined,
      feedbackComment: cleanText(o.feedbackComment, 500) || undefined,
      attachments: sanitizeAttachments(o.attachments),
      timeline,
    });
  }
  return result;
}

let complaints: Complaint[] = loadStore();
const sseClients = new Set<Response>();

function broadcastEvent(event: string, data: unknown): void {
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(payload);
    } catch {
      sseClients.delete(res);
    }
  }
}

function broadcastPresence(): void {
  broadcastEvent('presence:update', { connectedClients: sseClients.size });
}

function runSlaEscalationCheck(): void {
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  let changed = false;

  for (let i = 0; i < complaints.length; i++) {
    const c = complaints[i];
    if (c.status === 'Open' || c.status === 'In Progress') {
      if (Date.parse(c.slaDueAt) < nowMs) {
        const updated: Complaint = {
          ...c,
          status: 'Escalated',
          updatedAt: nowIso,
          timeline: [
            ...c.timeline,
            {
              id: `tl-${crypto.randomUUID()}`,
              author: 'SLA Auto-Escalation',
              role: 'admin',
              timestamp: nowIso,
              type: 'escalation',
              message: `SLA target (${SLA_HOURS_BY_PRIORITY[c.priority]}h) exceeded. Automatically escalated for priority review.`,
            },
          ],
        };
        complaints[i] = updated;
        broadcastEvent('complaint:updated', updated);
        changed = true;
      }
    }
  }

  if (changed) {
    persistStore(complaints);
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '6mb' }));

  // Periodically check SLA breaches on the server and broadcast real escalations
  const escalationTimer = setInterval(runSlaEscalationCheck, 60_000);
  escalationTimer.unref();

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      connectedClients: sseClients.size,
      totalComplaints: complaints.length,
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/events', (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    sseClients.add(res);
    res.write(`event: connected\ndata: ${JSON.stringify({ connectedClients: sseClients.size })}\n\n`);
    broadcastPresence();

    const keepAlive = setInterval(() => {
      try {
        res.write(': keepalive\n\n');
      } catch {
        clearInterval(keepAlive);
        sseClients.delete(res);
      }
    }, 25_000);

    req.on('close', () => {
      clearInterval(keepAlive);
      sseClients.delete(res);
      broadcastPresence();
    });
  });

  app.get('/api/complaints', (_req: Request, res: Response) => {
    runSlaEscalationCheck();
    res.json({
      complaints,
      connectedClients: sseClients.size,
    });
  });

  app.post('/api/complaints', (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const title = cleanText(body.title, 200);
    const description = cleanText(body.description, 2000);
    const location = cleanText(body.location, 200);
    const category = body.category as ComplaintCategory;
    const priority = body.priority as ComplaintPriority;

    if (title.length < 6) {
      res.status(400).json({ error: 'Title must be at least 6 characters.' });
      return;
    }
    if (location.length < 3) {
      res.status(400).json({ error: 'Location must be at least 3 characters.' });
      return;
    }
    if (description.length < 20) {
      res.status(400).json({ error: 'Description must be at least 20 characters.' });
      return;
    }
    if (!VALID_CATEGORIES.has(category)) {
      res.status(400).json({ error: 'Invalid complaint category.' });
      return;
    }
    if (!VALID_PRIORITIES.has(priority)) {
      res.status(400).json({ error: 'Invalid priority level.' });
      return;
    }

    const isAnonymous = Boolean(body.isAnonymous);
    const voterId = cleanText(body.voterId, 80);
    const studentName = cleanText(body.submittedBy, 80) || 'Campus Student';
    const studentId = cleanText(body.studentId, 40) || 'STUDENT';
    const studentEmail = cleanText(body.studentEmail, 120) || 'student@campus.edu';
    const dept = getDeptForCategory(category);
    const now = new Date();
    const nowIso = now.toISOString();
    const slaDueIso = new Date(
      now.getTime() + SLA_HOURS_BY_PRIORITY[priority] * 3600 * 1000
    ).toISOString();

    const id = nextTicketId(complaints);
    const created: Complaint = {
      id,
      title,
      description,
      category,
      departmentId: dept.id,
      location,
      priority,
      status: 'Open',
      submittedBy: isAnonymous ? 'Anonymous Student' : studentName,
      studentId: isAnonymous ? `ANON-${crypto.randomInt(1000, 9999)}` : studentId,
      studentEmail: isAnonymous ? 'hidden@privacy.campus.edu' : studentEmail,
      isAnonymous,
      assignedTo: dept.lead,
      createdAt: nowIso,
      updatedAt: nowIso,
      slaDueAt: slaDueIso,
      upvotes: voterId ? 1 : 0,
      upvotedBy: voterId ? [voterId] : [],
      attachments: sanitizeAttachments(body.attachments),
      timeline: [
        {
          id: `tl-${crypto.randomUUID()}`,
          author: isAnonymous ? 'Anonymous Student' : studentName,
          role: 'student',
          timestamp: nowIso,
          type: 'created',
          message: `${isAnonymous ? 'Anonymous report' : 'Ticket'} submitted and routed to ${dept.name}.`,
        },
      ],
    };

    complaints = [created, ...complaints];
    persistStore(complaints);
    broadcastEvent('complaint:created', created);
    res.status(201).json(created);
  });

  app.patch('/api/complaints/:id', (req: Request, res: Response) => {
    const idx = complaints.findIndex((c) => c.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Complaint not found.' });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const actor = cleanText(body.actor, 80) || 'Operations Desk';
    const role: UserRole = VALID_ROLES.has(body.role as UserRole)
      ? (body.role as UserRole)
      : 'staff';
    const now = new Date();
    const nowIso = now.toISOString();

    const current = complaints[idx];
    const next: Complaint = {
      ...current,
      timeline: [...current.timeline],
      updatedAt: nowIso,
    };

    let mutated = false;

    if (typeof body.status === 'string' && VALID_STATUSES.has(body.status as ComplaintStatus)) {
      const nextStatus = body.status as ComplaintStatus;
      if (nextStatus !== current.status) {
        const resolutionSummary = cleanText(body.resolutionSummary, 1000);
        next.status = nextStatus;
        if (nextStatus === 'Resolved' || nextStatus === 'Closed') {
          next.resolvedAt = current.resolvedAt ?? nowIso;
          if (resolutionSummary) {
            next.resolutionSummary = resolutionSummary;
          }
        } else {
          next.resolvedAt = undefined;
        }
        next.timeline.push({
          id: `tl-${crypto.randomUUID()}`,
          author: actor,
          role,
          timestamp: nowIso,
          type: 'status',
          message:
            resolutionSummary && (nextStatus === 'Resolved' || nextStatus === 'Closed')
              ? `Status changed from ${current.status} to ${nextStatus}. Summary: ${resolutionSummary}`
              : `Status changed from ${current.status} to ${nextStatus}.`,
        });
        mutated = true;
      }
    }

    if (typeof body.priority === 'string' && VALID_PRIORITIES.has(body.priority as ComplaintPriority)) {
      const nextPriority = body.priority as ComplaintPriority;
      if (nextPriority !== current.priority) {
        next.priority = nextPriority;
        next.slaDueAt = new Date(
          Date.parse(current.createdAt) + SLA_HOURS_BY_PRIORITY[nextPriority] * 3600 * 1000
        ).toISOString();
        next.timeline.push({
          id: `tl-${crypto.randomUUID()}`,
          author: actor,
          role,
          timestamp: nowIso,
          type: 'assignment',
          message: `Priority changed from ${current.priority} to ${nextPriority} (${SLA_HOURS_BY_PRIORITY[nextPriority]}h SLA).`,
        });
        mutated = true;
      }
    }

    if (typeof body.departmentId === 'string') {
      const dept = getDeptById(body.departmentId);
      const assignedTo = cleanText(body.assignedTo, 80) || dept?.lead || current.assignedTo;
      if (dept && (dept.id !== current.departmentId || assignedTo !== current.assignedTo)) {
        next.departmentId = dept.id;
        next.assignedTo = assignedTo;
        next.timeline.push({
          id: `tl-${crypto.randomUUID()}`,
          author: actor,
          role,
          timestamp: nowIso,
          type: 'assignment',
          message: `Reassigned to ${dept.name} (${assignedTo}).`,
        });
        mutated = true;
      }
    } else if (typeof body.assignedTo === 'string') {
      const assignedTo = cleanText(body.assignedTo, 80);
      if (assignedTo && assignedTo !== current.assignedTo) {
        next.assignedTo = assignedTo;
        next.timeline.push({
          id: `tl-${crypto.randomUUID()}`,
          author: actor,
          role,
          timestamp: nowIso,
          type: 'assignment',
          message: `Assigned officer updated to ${assignedTo}.`,
        });
        mutated = true;
      }
    }

    if (!mutated) {
      res.json(current);
      return;
    }

    complaints[idx] = next;
    persistStore(complaints);
    broadcastEvent('complaint:updated', next);
    res.json(next);
  });

  app.post('/api/complaints/:id/upvote', (req: Request, res: Response) => {
    const idx = complaints.findIndex((c) => c.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Complaint not found.' });
      return;
    }
    const voterId = cleanText((req.body as Record<string, unknown>).voterId, 80);
    if (!voterId) {
      res.status(400).json({ error: 'Missing voterId.' });
      return;
    }

    const current = complaints[idx];
    const hasVoted = current.upvotedBy.includes(voterId);
    const nextUpvotedBy = hasVoted
      ? current.upvotedBy.filter((v) => v !== voterId)
      : [...current.upvotedBy, voterId];
    const next: Complaint = {
      ...current,
      upvotedBy: nextUpvotedBy,
      upvotes: Math.max(0, current.upvotes + (hasVoted ? -1 : 1)),
    };

    complaints[idx] = next;
    persistStore(complaints);
    broadcastEvent('complaint:updated', next);
    res.json(next);
  });

  app.post('/api/complaints/:id/comments', (req: Request, res: Response) => {
    const idx = complaints.findIndex((c) => c.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Complaint not found.' });
      return;
    }
    const body = req.body as Record<string, unknown>;
    const message = cleanText(body.message, 1000);
    if (!message) {
      res.status(400).json({ error: 'Comment message cannot be empty.' });
      return;
    }
    const author = cleanText(body.author, 80) || 'Campus User';
    const role: UserRole = VALID_ROLES.has(body.role as UserRole)
      ? (body.role as UserRole)
      : 'student';
    const isInternal = role !== 'student' && Boolean(body.isInternal);
    const nowIso = new Date().toISOString();

    const current = complaints[idx];
    const next: Complaint = {
      ...current,
      updatedAt: nowIso,
      timeline: [
        ...current.timeline,
        {
          id: `tl-${crypto.randomUUID()}`,
          author,
          role,
          timestamp: nowIso,
          type: isInternal ? 'internal' : 'comment',
          message,
        },
      ],
    };

    complaints[idx] = next;
    persistStore(complaints);
    broadcastEvent('complaint:updated', next);
    res.json(next);
  });

  app.post('/api/complaints/:id/feedback', (req: Request, res: Response) => {
    const idx = complaints.findIndex((c) => c.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Complaint not found.' });
      return;
    }
    const body = req.body as Record<string, unknown>;
    const rawRating = Number(body.rating);
    if (!Number.isFinite(rawRating) || rawRating < 1 || rawRating > 5) {
      res.status(400).json({ error: 'Rating must be between 1 and 5.' });
      return;
    }
    const rating = Math.round(rawRating);
    const comment = cleanText(body.comment, 500);
    const author = cleanText(body.author, 80) || 'Student';
    const nowIso = new Date().toISOString();

    const current = complaints[idx];
    const next: Complaint = {
      ...current,
      rating,
      feedbackComment: comment || undefined,
      status: 'Closed',
      resolvedAt: current.resolvedAt ?? nowIso,
      updatedAt: nowIso,
      timeline: [
        ...current.timeline,
        {
          id: `tl-${crypto.randomUUID()}`,
          author,
          role: 'student',
          timestamp: nowIso,
          type: 'status',
          message: `Rated ${rating}/5 and confirmed resolution. Ticket Closed.${comment ? ` "${comment}"` : ''}`,
        },
      ],
    };

    complaints[idx] = next;
    persistStore(complaints);
    broadcastEvent('complaint:updated', next);
    res.json(next);
  });

  app.post('/api/complaints/bulk-status', (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const ids = Array.isArray(body.ids)
      ? body.ids.filter((x): x is string => typeof x === 'string')
      : [];
    const status = body.status as ComplaintStatus;
    if (ids.length === 0 || !VALID_STATUSES.has(status)) {
      res.status(400).json({ error: 'Invalid bulk status request.' });
      return;
    }

    const actor = cleanText(body.actor, 80) || 'Operations Desk';
    const role: UserRole = VALID_ROLES.has(body.role as UserRole)
      ? (body.role as UserRole)
      : 'staff';
    const idSet = new Set(ids);
    const nowIso = new Date().toISOString();
    const updatedList: Complaint[] = [];

    complaints = complaints.map((c) => {
      if (!idSet.has(c.id) || c.status === status) return c;
      const next: Complaint = {
        ...c,
        status,
        updatedAt: nowIso,
        resolvedAt:
          status === 'Resolved' || status === 'Closed'
            ? c.resolvedAt ?? nowIso
            : undefined,
        timeline: [
          ...c.timeline,
          {
            id: `tl-${crypto.randomUUID()}`,
            author: actor,
            role,
            timestamp: nowIso,
            type: 'status',
            message: `Bulk status update: changed from ${c.status} to ${status}.`,
          },
        ],
      };
      updatedList.push(next);
      return next;
    });

    persistStore(complaints);
    broadcastEvent('complaints:bulk_updated', updatedList);
    res.json({ updated: updatedList });
  });

  app.post('/api/complaints/bulk-delete', (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const ids = Array.isArray(body.ids)
      ? body.ids.filter((x): x is string => typeof x === 'string')
      : [];
    if (ids.length === 0) {
      res.status(400).json({ error: 'No ticket IDs specified.' });
      return;
    }
    const idSet = new Set(ids);
    complaints = complaints.filter((c) => !idSet.has(c.id));
    persistStore(complaints);
    broadcastEvent('complaints:bulk_deleted', { ids });
    res.json({ deleted: ids });
  });

  app.post('/api/complaints/import', (req: Request, res: Response) => {
    const normalized = normalizeComplaintArray((req.body as Record<string, unknown>)?.complaints);
    if (!normalized) {
      res.status(400).json({ error: 'Expected a valid array of complaints.' });
      return;
    }
    complaints = normalized;
    persistStore(complaints);
    broadcastEvent('complaints:replaced', complaints);
    res.json({ complaints });
  });

  app.delete('/api/complaints/:id', (req: Request, res: Response) => {
    const before = complaints.length;
    complaints = complaints.filter((c) => c.id !== req.params.id);
    if (complaints.length !== before) {
      persistStore(complaints);
      broadcastEvent('complaint:deleted', { id: req.params.id });
    }
    res.status(204).end();
  });

  app.delete('/api/complaints', (_req: Request, res: Response) => {
    complaints = [];
    persistStore(complaints);
    broadcastEvent('complaints:replaced', complaints);
    res.status(204).end();
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`CampusDesk real-time server listening on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
