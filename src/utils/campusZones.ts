import { Complaint, ComplaintCategory } from '../types/complaint';
import { getSlaInfo } from './storage';

export interface CampusZone {
  id: string;
  name: string;
  shortLabel: string;
  keywords: string[];
  defaultLocation: string;
  defaultCategory: ComplaintCategory;
  // SVG rectangle layout inside 800x440 viewBox
  x: number;
  y: number;
  w: number;
  h: number;
}

export const CAMPUS_ZONES: CampusZone[] = [
  {
    id: 'library',
    name: 'Central Library',
    shortLabel: 'Library',
    keywords: ['library', 'reading', 'periodical', 'kiosk', 'books'],
    defaultLocation: 'Central Library, 2nd Floor North Wing',
    defaultCategory: 'Labs & Library',
    x: 295,
    y: 145,
    w: 210,
    h: 98,
  },
  {
    id: 'hostel-a',
    name: 'Hostel Block A',
    shortLabel: 'Hostel A',
    keywords: ['block a', 'hostel a', 'girls hostel'],
    defaultLocation: 'Hostel Block A, Floor 2',
    defaultCategory: 'Hostel',
    x: 42,
    y: 44,
    w: 175,
    h: 112,
  },
  {
    id: 'hostel-b',
    name: 'Hostel Block B',
    shortLabel: 'Hostel B',
    keywords: ['block b', 'hostel b', 'boys hostel'],
    defaultLocation: 'Hostel Block B, Floor 2 Corridor',
    defaultCategory: 'Hostel',
    x: 42,
    y: 205,
    w: 175,
    h: 112,
  },
  {
    id: 'engineering',
    name: 'Engineering Block C',
    shortLabel: 'Eng. Block C',
    keywords: ['engineering', 'block c', 'lab', 'computer', 'classroom'],
    defaultLocation: 'Engineering Block C, Lab 302',
    defaultCategory: 'Labs & Library',
    x: 583,
    y: 44,
    w: 175,
    h: 112,
  },
  {
    id: 'auditorium',
    name: 'Main Auditorium',
    shortLabel: 'Auditorium',
    keywords: ['auditorium', 'seminar', 'hall', 'admin'],
    defaultLocation: 'Main Auditorium Lobby',
    defaultCategory: 'Infrastructure',
    x: 583,
    y: 205,
    w: 175,
    h: 112,
  },
  {
    id: 'cafeteria',
    name: 'Cafeteria & Canteen',
    shortLabel: 'Canteen',
    keywords: ['cafeteria', 'canteen', 'dining', 'mess', 'food'],
    defaultLocation: 'Cafeteria Dining Hall',
    defaultCategory: 'Food & Canteen',
    x: 295,
    y: 44,
    w: 210,
    h: 64,
  },
  {
    id: 'sports',
    name: 'Sports Complex',
    shortLabel: 'Sports',
    keywords: ['sport', 'gym', 'court', 'ground', 'locker', 'washroom'],
    defaultLocation: 'Sports Complex Locker Area',
    defaultCategory: 'Cleanliness',
    x: 295,
    y: 280,
    w: 210,
    h: 72,
  },
  {
    id: 'south-gate',
    name: 'South Gate & Transit',
    shortLabel: 'South Gate',
    keywords: ['gate', 'bus', 'shuttle', 'transit', 'parking', 'walkway'],
    defaultLocation: 'South Gate Bus Bay',
    defaultCategory: 'Transport',
    x: 235,
    y: 382,
    w: 330,
    h: 40,
  },
];

export interface ZoneStats {
  zone: CampusZone;
  tickets: Complaint[];
  openCount: number;
  overdueCount: number;
  resolvedCount: number;
}

export function matchZoneForComplaint(complaint: Complaint): CampusZone | null {
  const hay = `${complaint.location} ${complaint.title} ${complaint.category}`.toLowerCase();
  for (const zone of CAMPUS_ZONES) {
    if (zone.keywords.some((kw) => hay.includes(kw))) {
      return zone;
    }
  }
  return null;
}

export function computeZoneStats(complaints: Complaint[]): ZoneStats[] {
  return CAMPUS_ZONES.map((zone) => {
    const tickets = complaints.filter((c) => matchZoneForComplaint(c)?.id === zone.id);
    const active = tickets.filter((c) => c.status !== 'Resolved' && c.status !== 'Closed');
    const overdueCount = active.filter(
      (c) => c.status === 'Escalated' || getSlaInfo(c).state === 'overdue'
    ).length;
    const resolvedCount = tickets.filter(
      (c) => c.status === 'Resolved' || c.status === 'Closed'
    ).length;
    return {
      zone,
      tickets,
      openCount: active.length,
      overdueCount,
      resolvedCount,
    };
  });
}
