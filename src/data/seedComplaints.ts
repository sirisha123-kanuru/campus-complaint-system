import { Complaint, Department } from '../types/complaint';
import { UNIVERSITY_CAMPUS_IMAGE } from '../assets/universityCampusImage';

export const CAMPUS_ASSETS = {
  banner: UNIVERSITY_CAMPUS_IMAGE,
  wifiEvidence: '/src/assets/images/evidence_wifi_router_1798472409032.jpg',
  hostelEvidence: '/src/assets/images/evidence_hostel_corridor_1798472407823.jpg',
  labEvidence: '/src/assets/images/evidence_lab_equipment_1798472410768.jpg',
  adminAvatar: '/src/assets/images/avatar_admin_portrait_1798472409578.jpg',
};

export const DEPARTMENTS: Department[] = [
  {
    id: 'hostel',
    name: 'Hostel Welfare Office',
    lead: 'Meera Krishnan',
    email: 'hostel-admin@campus.edu',
    slaHours: 48,
    categories: ['Hostel'],
    building: 'Residence Block A, Ground Floor',
  },
  {
    id: 'canteen',
    name: 'Food & Mess Committee',
    lead: 'Lakshmi Prasad',
    email: 'mess-committee@campus.edu',
    slaHours: 24,
    categories: ['Food & Canteen'],
    building: 'Central Cafeteria Annex',
  },
  {
    id: 'facilities',
    name: 'Estates & Maintenance',
    lead: 'Ramesh Nair',
    email: 'estates@campus.edu',
    slaHours: 24,
    categories: ['Infrastructure', 'Cleanliness'],
    building: 'Service Annex B',
  },
  {
    id: 'it',
    name: 'IT & Network Services',
    lead: 'Vikram Deshmukh',
    email: 'it-desk@campus.edu',
    slaHours: 24,
    categories: ['Wi-Fi & Internet'],
    building: 'Technology Center, Floor 2',
  },
  {
    id: 'academics',
    name: 'Academics, Labs & Library',
    lead: 'Dr. Aris Rahman',
    email: 'academics@campus.edu',
    slaHours: 48,
    categories: ['Academic', 'Labs & Library'],
    building: 'Central Library, Room 104',
  },
  {
    id: 'admin',
    name: 'Administration & Accounts',
    lead: 'Priya Venkatesh',
    email: 'admin-office@campus.edu',
    slaHours: 72,
    categories: ['Administration'],
    building: 'Administrative Block, Room 101',
  },
  {
    id: 'safety',
    name: 'Campus Safety & Transit',
    lead: 'Suresh Reddy',
    email: 'security@campus.edu',
    slaHours: 6,
    categories: ['Transport', 'Safety & Security'],
    building: 'Main Gate Operations Desk',
  },
];

export const INITIAL_COMPLAINTS: Complaint[] = [];

