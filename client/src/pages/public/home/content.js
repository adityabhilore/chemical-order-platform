// Words used on the home page. Only true statements about how the platform works:
// no invented products, prices, stock, customers, numbers or certifications.
import {
  BadgeIndianRupee,
  Building2,
  ClipboardList,
  FileText,
  History,
  Layers,
  PhoneCall,
  Search,
  ShieldCheck,
} from 'lucide-react';

/** Used until the team writes its own hero text in Admin > Site content (shared constant). */
export { DEFAULT_HERO } from '@bhilore/shared/constants/content';

export const HERO_POINTS = [
  'Confirmed prices in ₹, or request a quote',
  'SDS / TDS where available',
  'No online payment',
];

export const STEPS = [
  {
    icon: Search,
    title: 'Find the right product',
    text: 'Search by name, CAS number or category, then choose the grade and pack size you need.',
  },
  {
    icon: ClipboardList,
    title: 'Submit an order request',
    text: 'Add products and quantities and send one request. No online payment is needed.',
  },
  {
    icon: PhoneCall,
    title: 'Our team confirms with you',
    text: 'We contact you to confirm price, availability and delivery before anything is final.',
  },
];

/** Shown in the "Why choose us" spot until the team writes its own cards (all true). */
export const FEATURES = [
  {
    icon: Layers,
    title: 'One combined catalogue',
    text: 'Every product in one place, searchable by name or CAS number.',
  },
  {
    icon: ShieldCheck,
    title: 'Grades and pack sizes',
    text: 'Each product lists its available grades and pack sizes, with the minimum order shown.',
  },
  {
    icon: BadgeIndianRupee,
    title: 'Clear prices or a quote',
    text: 'Confirmed prices are shown in ₹. Where a price is not confirmed, you can request a quote.',
  },
  {
    icon: FileText,
    title: 'Technical documents',
    text: 'Safety and technical data sheets are attached to products where available.',
  },
  {
    icon: History,
    title: 'Track your requests',
    text: 'Follow the status of each order request from your business account.',
  },
  {
    icon: Building2,
    title: 'Business details saved',
    text: 'Save your company name and GSTIN once instead of typing them every time.',
  },
];
