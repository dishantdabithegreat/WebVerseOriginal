import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type { WebsiteManifest } from '../shared/types.ts';

export interface StoredUser {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  platformRole: 'user' | 'admin';
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  instanceId: string;
  actorId: string;
  actorEmail: string;
  action: string;
  resourceType: string;
  resourceId: string;
  summary: string;
  requestId?: string;
  createdAt: string;
}

// Commerce & Auction entities
export interface CommerceProduct {
  id: string;
  instanceId: string;
  title: string;
  sku: string;
  category: string;
  priceCents: number;
  stock: number;
  sellerName?: string;
  description: string;
  variants: string[];
  isAuction?: boolean;
  currentBidCents?: number;
  minIncrementCents?: number;
  highestBidder?: string;
  bidCount?: number;
  endsAt?: string;
  createdAt: string;
}

export interface CommerceCartItem {
  productId: string;
  variant: string;
  quantity: number;
}

export interface CommerceOrder {
  id: string;
  instanceId: string;
  userId: string;
  customerEmail: string;
  customerName: string;
  shippingAddress: string;
  items: Array<{ productId: string; title: string; variant: string; quantity: number; unitPriceCents: number }>;
  couponCode?: string;
  discountCents: number;
  subtotalCents: number;
  totalCents: number;
  status: 'confirmed' | 'processing' | 'shipped' | 'delivered' | 'refunded';
  idempotencyKey?: string;
  escrowReleased?: boolean;
  createdAt: string;
}

export interface AuctionBid {
  id: string;
  instanceId: string;
  productId: string;
  bidderId: string;
  bidderName: string;
  amountCents: number;
  createdAt: string;
}

// Booking entities
export interface BookingResource {
  id: string;
  instanceId: string;
  name: string;
  category: string;
  description: string;
  durationMinutes: number;
  capacityPerSlot: number;
  priceCents: number;
  slots: string[];
}

export interface BookingReservation {
  id: string;
  instanceId: string;
  resourceId: string;
  resourceName: string;
  userId: string;
  guestName: string;
  guestEmail: string;
  date: string;
  slot: string;
  partySize: number;
  notes?: string;
  ticketCode: string;
  checkedIn: boolean;
  status: 'confirmed' | 'checked_in' | 'completed' | 'cancelled';
  createdAt: string;
}

// Content & Wiki entities
export interface ContentRevision {
  version: number;
  title: string;
  body: string;
  editorName: string;
  summary: string;
  createdAt: string;
}

export interface ContentComment {
  id: string;
  authorId: string;
  authorName: string;
  body: string;
  createdAt: string;
}

export interface ContentItem {
  id: string;
  instanceId: string;
  slug: string;
  title: string;
  category: string;
  tags: string[];
  body: string;
  status: 'draft' | 'published';
  authorName: string;
  metadata?: Record<string, string | number>;
  revisions: ContentRevision[];
  comments: ContentComment[];
  createdAt: string;
  updatedAt: string;
}

// Community & Moderation entities
export interface CommunityReply {
  id: string;
  authorId: string;
  authorName: string;
  body: string;
  upvotes: number;
  isAccepted?: boolean;
  createdAt: string;
}

export interface CommunityPost {
  id: string;
  instanceId: string;
  authorId: string;
  authorName: string;
  title: string;
  body: string;
  topic: string;
  ratingScore?: number;
  metadata?: Record<string, string | number>;
  upvotes: number;
  voterIds: string[];
  acceptedReplyId?: string;
  replies: CommunityReply[];
  createdAt: string;
}

export interface ModerationReport {
  id: string;
  instanceId: string;
  postId: string;
  postTitle: string;
  reporterName: string;
  reason: string;
  status: 'open' | 'resolved' | 'dismissed';
  createdAt: string;
}

// Education LMS entities
export interface EducationLesson {
  id: string;
  title: string;
  durationMin: number;
  summary: string;
  content: string;
}

export interface EducationQuizQuestion {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
}

export interface EducationCourse {
  id: string;
  instanceId: string;
  title: string;
  instructor: string;
  level: string;
  description: string;
  passingScorePercent: number;
  lessons: EducationLesson[];
  quiz: EducationQuizQuestion[];
}

export interface EducationEnrollment {
  id: string;
  instanceId: string;
  courseId: string;
  userId: string;
  learnerName: string;
  completedLessonIds: string[];
  bestScorePercent?: number;
  passed: boolean;
  certificateCode?: string;
  enrolledAt: string;
}

// Finance & Simulation entities
export interface FinanceAccount {
  id: string;
  instanceId: string;
  accountNumber: string;
  label: string;
  type: 'checking' | 'savings' | 'reserve' | 'offset_pool';
  balanceCents: number;
  currency: string;
}

export interface FinanceLedgerEntry {
  id: string;
  instanceId: string;
  fromAccountId: string;
  fromLabel: string;
  toAccountId: string;
  toLabel: string;
  amountCents: number;
  memo: string;
  idempotencyKey?: string;
  createdAt: string;
}

export interface FinanceBudget {
  id: string;
  instanceId: string;
  category: string;
  limitCents: number;
  spentCents: number;
}

export interface InsuranceClaim {
  id: string;
  instanceId: string;
  policyNumber: string;
  claimantName: string;
  incidentType: string;
  amountCents: number;
  description: string;
  status: 'submitted' | 'under_review' | 'approved' | 'denied';
  createdAt: string;
}

export interface CarbonRetirement {
  id: string;
  instanceId: string;
  serialCode: string;
  projectName: string;
  tonnesCo2e: number;
  beneficiaryName: string;
  createdAt: string;
}

// Operations & Workflow Pipelines
export interface OpsPipelineItem {
  id: string;
  instanceId: string;
  referenceCode: string;
  title: string;
  category: string;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  requesterName: string;
  requesterEmail: string;
  details: string;
  status: 'new' | 'in_review' | 'approved' | 'in_progress' | 'completed' | 'rejected';
  assignee?: string;
  metadata?: Record<string, string | number>;
  createdAt: string;
  updatedAt: string;
}

export interface WaitlistSubscriber {
  id: string;
  instanceId: string;
  email: string;
  name: string;
  referralCode: string;
  referredByCode?: string;
  referralCount: number;
  createdAt: string;
}

// Technical Platform entities
export interface DeveloperApiKey {
  id: string;
  instanceId: string;
  name: string;
  prefix: string;
  keyHash: string;
  scopes: string[];
  revoked: boolean;
  createdAt: string;
}

export interface WebhookLog {
  id: string;
  instanceId: string;
  event: string;
  targetUrl: string;
  signature: string;
  statusCode: number;
  createdAt: string;
}

export interface DriveFileItem {
  id: string;
  instanceId: string;
  name: string;
  folder: string;
  mimeType: string;
  sizeKb: number;
  shareToken?: string;
  shareExpiresAt?: string;
  trashed: boolean;
  createdAt: string;
}

export interface SavedUtilityPreset {
  id: string;
  instanceId: string;
  toolSlug: string;
  name: string;
  inputJson: string;
  outputSummary: string;
  createdAt: string;
}

export interface GeoFeatureItem {
  id: string;
  instanceId: string;
  name: string;
  kind: 'station' | 'waypoint' | 'facility';
  lat: number;
  lng: number;
  tempC?: number;
  aqi?: number;
  notes: string;
}

export interface SimChainBlock {
  index: number;
  instanceId: string;
  timestamp: string;
  prevHash: string;
  hash: string;
  transactions: Array<{ id: string; from: string; to: string; amount: number; memo: string }>;
}

export interface DaoProposal {
  id: string;
  instanceId: string;
  title: string;
  summary: string;
  votesFor: number;
  votesAgainst: number;
  quorum: number;
  voterIds: string[];
  status: 'active' | 'passed' | 'rejected';
  createdAt: string;
}

export interface WorkspaceRecord {
  id: string;
  instanceId: string;
  kind: string; // e.g., 'builder_layout', 'dating_match', 'channel_msg', 'sprint_task', 'feature_flag', 'donor_pledge', 'membership_tier', 'rsvp', 'esports_match', 'triage_check'
  title: string;
  payload: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface WebverseDatabase {
  schemaVersion?: number;
  users: StoredUser[];
  instances: WebsiteManifest[];
  auditLogs: AuditLogEntry[];
  products: CommerceProduct[];
  carts: Record<string, CommerceCartItem[]>; // key: `${instanceId}:${userId}`
  orders: CommerceOrder[];
  bids: AuctionBid[];
  bookingResources: BookingResource[];
  reservations: BookingReservation[];
  contentItems: ContentItem[];
  communityPosts: CommunityPost[];
  moderationReports: ModerationReport[];
  courses: EducationCourse[];
  enrollments: EducationEnrollment[];
  financeAccounts: FinanceAccount[];
  financeLedger: FinanceLedgerEntry[];
  financeBudgets: FinanceBudget[];
  insuranceClaims: InsuranceClaim[];
  carbonRetirements: CarbonRetirement[];
  opsItems: OpsPipelineItem[];
  waitlist: WaitlistSubscriber[];
  apiKeys: DeveloperApiKey[];
  webhookLogs: WebhookLog[];
  driveFiles: DriveFileItem[];
  utilityPresets: SavedUtilityPreset[];
  geoFeatures: GeoFeatureItem[];
  chainBlocks: SimChainBlock[];
  daoProposals: DaoProposal[];
  workspaceRecords: WorkspaceRecord[];
  idempotencyResponses: Record<string, unknown>;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'webverse-db.json');

function emptyDatabase(): WebverseDatabase {
  return {
    schemaVersion: 2,
    users: [],
    instances: [],
    auditLogs: [],
    products: [],
    carts: {},
    orders: [],
    bids: [],
    bookingResources: [],
    reservations: [],
    contentItems: [],
    communityPosts: [],
    moderationReports: [],
    courses: [],
    enrollments: [],
    financeAccounts: [],
    financeLedger: [],
    financeBudgets: [],
    insuranceClaims: [],
    carbonRetirements: [],
    opsItems: [],
    waitlist: [],
    apiKeys: [],
    webhookLogs: [],
    driveFiles: [],
    utilityPresets: [],
    geoFeatures: [],
    chainBlocks: [],
    daoProposals: [],
    workspaceRecords: [],
    idempotencyResponses: {},
  };
}

class StoreManager {
  private db: WebverseDatabase = emptyDatabase();
  private initialized = false;
  private persistenceEnabled = process.env.NODE_ENV !== 'test';

  init(seedFn: (db: WebverseDatabase) => void) {
    if (this.initialized) return;
    if (this.persistenceEnabled && fs.existsSync(DB_FILE)) {
      try {
        const raw = fs.readFileSync(DB_FILE, 'utf8');
        const parsed = JSON.parse(raw) as Partial<WebverseDatabase>;
        this.db = { ...emptyDatabase(), ...parsed };
        if (this.db.instances.length === 0 || (parsed.schemaVersion ?? 1) < 2) {
          // Preserve user accounts and custom user-created websites when upgrading seed schema to v2
          const preservedUsers = this.db.users;
          const preservedCustomInstances = this.db.instances.filter((i) => !i.isDemo);
          const customIds = new Set(preservedCustomInstances.map((i) => i.id));
          const fresh = emptyDatabase();
          seedFn(fresh);
          fresh.users = preservedUsers;
          fresh.instances = [...preservedCustomInstances, ...fresh.instances];
          // Keep records belonging to custom user instances
          fresh.products.push(...this.db.products.filter((x) => customIds.has(x.instanceId)));
          fresh.orders.push(...this.db.orders.filter((x) => customIds.has(x.instanceId)));
          fresh.reservations.push(...this.db.reservations.filter((x) => customIds.has(x.instanceId)));
          fresh.contentItems.push(...this.db.contentItems.filter((x) => customIds.has(x.instanceId)));
          fresh.communityPosts.push(...this.db.communityPosts.filter((x) => customIds.has(x.instanceId)));
          fresh.opsItems.push(...this.db.opsItems.filter((x) => customIds.has(x.instanceId)));
          this.db = fresh;
          this.save();
        }
        this.initialized = true;
        return;
      } catch {
        this.db = emptyDatabase();
      }
    }
    seedFn(this.db);
    this.initialized = true;
    this.save();
  }

  resetForTests(seedFn: (db: WebverseDatabase) => void) {
    this.persistenceEnabled = false;
    this.db = emptyDatabase();
    seedFn(this.db);
    this.initialized = true;
  }

  get state(): WebverseDatabase {
    return this.db;
  }

  save() {
    if (!this.persistenceEnabled) return;
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpFile = `${DB_FILE}.${crypto.randomBytes(4).toString('hex')}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(this.db, null, 2), 'utf8');
    fs.renameSync(tmpFile, DB_FILE);
  }

  recordAudit(entry: Omit<AuditLogEntry, 'id' | 'createdAt'>) {
    this.db.auditLogs.unshift({
      ...entry,
      id: `aud_${crypto.randomBytes(6).toString('hex')}`,
      createdAt: new Date().toISOString(),
    });
    if (this.db.auditLogs.length > 500) {
      this.db.auditLogs = this.db.auditLogs.slice(0, 500);
    }
    this.save();
  }

  findInstanceBySlug(slug: string): WebsiteManifest | undefined {
    return this.db.instances.find((i) => i.slug === slug);
  }
}

export const store = new StoreManager();
export const makeId = (prefix: string) => `${prefix}_${crypto.randomBytes(5).toString('hex')}`;
