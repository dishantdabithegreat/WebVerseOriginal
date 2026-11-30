import { CATEGORY_REGISTRY } from '../shared/registry.ts';
import type { CategoryDefinition, WebsiteManifest, WebsiteNavItem } from '../shared/types.ts';
import { sha256Hex } from './security.ts';
import type { WebverseDatabase } from './store.ts';

interface BrandIdentity {
  brandName: string;
  tagline: string;
  nav: WebsiteNavItem[];
}

const BRAND_IDENTITIES: Record<string, BrandIdentity> = {
  'business-corporate': {
    brandName: 'Northstar Advisory Group',
    tagline: 'Enterprise strategy, architecture reviews, and transformation consulting.',
    nav: [
      { label: 'Practice & ROI', section: 'primary' },
      { label: 'Submit Brief', section: 'secondary' },
      { label: 'Client Pipeline', section: 'manage' },
    ],
  },
  'ecommerce-retail': {
    brandName: 'Kestrel Goods & Objects',
    tagline: 'Precision-crafted studio lighting, solid oak furniture, and desk hardware.',
    nav: [
      { label: 'Shop Catalog', section: 'primary' },
      { label: 'Shopping Bag', section: 'secondary' },
      { label: 'Orders', section: 'orders' },
      { label: 'Merchandiser', section: 'manage' },
    ],
  },
  'marketplace-classifieds': {
    brandName: 'Bazaar Exchange',
    tagline: 'Verified peer-to-peer marketplace with escrow buyer protection.',
    nav: [
      { label: 'Browse Listings', section: 'primary' },
      { label: 'Escrow Bag', section: 'secondary' },
      { label: 'Dispatches', section: 'orders' },
      { label: 'Sell Item', section: 'manage' },
    ],
  },
  'finance-banking': {
    brandName: 'Meridian Ledger Bank',
    tagline: 'Multi-account treasury, double-entry transfers, and budget controls (Sim).',
    nav: [
      { label: 'Accounts', section: 'primary' },
      { label: 'Transfers & Ledger', section: 'secondary' },
      { label: 'Budgets', section: 'manage' },
    ],
  },
  'insurance': {
    brandName: 'Shieldline Assurance',
    tagline: 'Instant underwriting quotes, policy schedules, and claims adjudication (Sim).',
    nav: [
      { label: 'Policies & Quote', section: 'primary' },
      { label: 'Claims Desk', section: 'manage' },
      { label: 'Ledger', section: 'secondary' },
    ],
  },
  'real-estate-property': {
    brandName: 'Hearthstone Realty',
    tagline: 'Architectural homes, lease listings, mortgage calculator, and private tours.',
    nav: [
      { label: 'Properties', section: 'primary' },
      { label: 'Tour Schedule', section: 'secondary' },
      { label: 'Agent Desk', section: 'manage' },
    ],
  },
  'travel-tourism': {
    brandName: 'Wayfinder Expeditions',
    tagline: 'Boutique stays, coastal itineraries, and instant booking confirmations.',
    nav: [
      { label: 'Stays & Tours', section: 'primary' },
      { label: 'My Trips', section: 'secondary' },
      { label: 'Check-In', section: 'manage' },
    ],
  },
  'food-hospitality': {
    brandName: 'Saffron & Stone Kitchen',
    tagline: 'Seasonal hearth dining, live menu exploration, and instant table booking.',
    nav: [
      { label: 'Menu & Tables', section: 'primary' },
      { label: 'Reservations', section: 'secondary' },
      { label: 'Host Stand', section: 'manage' },
    ],
  },
  'jobs-recruitment': {
    brandName: 'TalentBridge Careers',
    tagline: 'Transparent compensation roles, one-click applications, and hiring pipeline.',
    nav: [
      { label: 'Open Roles', section: 'primary' },
      { label: 'Apply', section: 'secondary' },
      { label: 'ATS Pipeline', section: 'manage' },
    ],
  },
  'auctions-trading': {
    brandName: 'Hammer & Gavel House',
    tagline: 'Timed collector lots, reserve validation, and live bid increment ledger.',
    nav: [
      { label: 'Auction Floor', section: 'primary' },
      { label: 'Bid Ledger', section: 'secondary' },
      { label: 'Consign Lot', section: 'manage' },
    ],
  },
  'automotive-mobility': {
    brandName: 'Veloce Motors & EV',
    tagline: 'Electric fleet configurator, loan & lease payment estimator, and reservations.',
    nav: [
      { label: 'Showroom', section: 'primary' },
      { label: 'Financing & Bag', section: 'secondary' },
      { label: 'Reservations', section: 'orders' },
      { label: 'Fleet Admin', section: 'manage' },
    ],
  },
  'agriculture-farming': {
    brandName: 'HarvestGrid Co-op',
    tagline: 'Farm-direct seasonal CSA crates, lot traceability, and bulk grain orders.',
    nav: [
      { label: 'Harvest Catalog', section: 'primary' },
      { label: 'Crate Bag', section: 'secondary' },
      { label: 'Shipments', section: 'orders' },
      { label: 'Grower Portal', section: 'manage' },
    ],
  },
  'construction-engineering': {
    brandName: 'Keystone Build & BIM',
    tagline: 'Material estimator, field RFIs, and milestone inspection workflows.',
    nav: [
      { label: 'Estimator & RFIs', section: 'primary' },
      { label: 'Submit RFI', section: 'secondary' },
      { label: 'Site Pipeline', section: 'manage' },
    ],
  },
  'logistics-transportation': {
    brandName: 'FreightPulse Logistics',
    tagline: 'Waybill tracking timelines, freight rate & ETA calculator, and dispatch ops.',
    nav: [
      { label: 'Track & Quote', section: 'primary' },
      { label: 'Book Dispatch', section: 'secondary' },
      { label: 'Fleet Queue', section: 'manage' },
    ],
  },
  'energy-utilities': {
    brandName: 'GridFlow Energy Portal',
    tagline: 'Smart meter kWh telemetry, time-of-use tariff estimator, and billing ledger.',
    nav: [
      { label: 'Meter & Tariffs', section: 'primary' },
      { label: 'Billing Ledger', section: 'secondary' },
      { label: 'Auto-Pay', section: 'manage' },
    ],
  },
  'social-networking': {
    brandName: 'PulseSphere Social',
    tagline: 'Topic-curated creator stream, threaded replies, upvotes, and moderation.',
    nav: [
      { label: 'Home Feed', section: 'primary' },
      { label: 'Compose Post', section: 'manage' },
      { label: 'Safety Queue', section: 'secondary' },
    ],
  },
  'video-streaming': {
    brandName: 'CineStream Studio',
    tagline: 'On-demand cinema player with playback speed, chapters, queue, and comments.',
    nav: [
      { label: 'Watch Theater', section: 'primary' },
      { label: 'Publish Episode', section: 'manage' },
      { label: 'Queue', section: 'secondary' },
    ],
  },
  'music-audio': {
    brandName: 'SoundWave FM',
    tagline: 'Interactive Web Audio synth player, track scrubber, BPM metadata, and notes.',
    nav: [
      { label: 'Listen Now', section: 'primary' },
      { label: 'Submit Track', section: 'manage' },
      { label: 'Playlists', section: 'secondary' },
    ],
  },
  'news-journalism': {
    brandName: 'The Daily Meridian',
    tagline: 'Independent broadsheet journalism, breaking dispatches, and archive.',
    nav: [
      { label: 'Front Page', section: 'primary' },
      { label: 'Newsroom Edit', section: 'manage' },
      { label: 'Revisions', section: 'secondary' },
    ],
  },
  'blogging-publishing': {
    brandName: 'Quill & Folio',
    tagline: 'Long-form essays, reading progress bar, drafts, and reader discussions.',
    nav: [
      { label: 'Essays', section: 'primary' },
      { label: 'Write & Drafts', section: 'manage' },
      { label: 'History', section: 'secondary' },
    ],
  },
  'forums-communities': {
    brandName: 'StackAgora Q&A',
    tagline: 'Technical Q&A with answer voting and verified accepted-solution pinning.',
    nav: [
      { label: 'Questions', section: 'primary' },
      { label: 'Ask Question', section: 'manage' },
      { label: 'Moderation', section: 'secondary' },
    ],
  },
  'wiki-knowledge-bases': {
    brandName: 'Codex Wiki',
    tagline: 'Collaborative engineering handbook with immutable revisions and rollback.',
    nav: [
      { label: 'Knowledge Tree', section: 'primary' },
      { label: 'Edit & History', section: 'manage' },
      { label: 'Revisions', section: 'secondary' },
    ],
  },
  'reviews-comparisons': {
    brandName: 'BenchMark Verdict',
    tagline: 'Lab-tested product benchmarks, rubric scores, and comparison matrix.',
    nav: [
      { label: 'Verdicts & Matrix', section: 'primary' },
      { label: 'Write Review', section: 'manage' },
      { label: 'Methodology', section: 'secondary' },
    ],
  },
  'books-reading': {
    brandName: 'FolioPress Reader',
    tagline: 'Configurable digital reader with sepia/night themes, font scale, and notes.',
    nav: [
      { label: 'eReader', section: 'primary' },
      { label: 'Publish Chapter', section: 'manage' },
      { label: 'Editions', section: 'secondary' },
    ],
  },
  'gaming-esports': {
    brandName: 'ApexArena Esports',
    tagline: 'Live tournament brackets, match score reporting, and competitive feed.',
    nav: [
      { label: 'Brackets & Feed', section: 'primary' },
      { label: 'Post Match', section: 'manage' },
      { label: 'Standings', section: 'secondary' },
    ],
  },
  'sports-recreation': {
    brandName: 'StrideClub Athletics',
    tagline: 'League standings table, court & turf reservations, and pass check-in.',
    nav: [
      { label: 'Standings & Courts', section: 'primary' },
      { label: 'My Bookings', section: 'secondary' },
      { label: 'Club Check-In', section: 'manage' },
    ],
  },
  'photography-creative-media': {
    brandName: 'Aperture Archive',
    tagline: 'Curated visual plates with EXIF camera telemetry and fullscreen lightbox.',
    nav: [
      { label: 'Gallery', section: 'primary' },
      { label: 'Publish Plate', section: 'manage' },
      { label: 'Editions', section: 'secondary' },
    ],
  },
  'advertising-marketing': {
    brandName: 'SignalCraft Growth',
    tagline: 'Live ad funnel & ROAS simulator, A/B headline tests, and campaign briefs.',
    nav: [
      { label: 'ROAS & Campaigns', section: 'primary' },
      { label: 'New Brief', section: 'secondary' },
      { label: 'Approvals', section: 'manage' },
    ],
  },
  'dating-relationships': {
    brandName: 'Kindred Match',
    tagline: 'Curated compatibility discovery, mutual matches, and icebreaker messaging.',
    nav: [
      { label: 'Discover & Chat', section: 'primary' },
      { label: 'Post Prompt', section: 'manage' },
      { label: 'Safety', section: 'secondary' },
    ],
  },
  'membership-subscription': {
    brandName: 'GuildPass Circle',
    tagline: 'Tiered creator memberships, annual billing toggle, and gated member perks.',
    nav: [
      { label: 'Tiers & Feed', section: 'primary' },
      { label: 'New Perk Post', section: 'manage' },
      { label: 'Member Reports', section: 'secondary' },
    ],
  },
  'education-elearning': {
    brandName: 'AcademiaFlow LMS',
    tagline: 'Structured video & reading modules, server-graded quizzes, and certificates.',
    nav: [
      { label: 'Curriculum', section: 'primary' },
      { label: 'Assessments', section: 'secondary' },
      { label: 'Certificates', section: 'manage' },
    ],
  },
  'research-science': {
    brandName: 'LabNotebook Commons',
    tagline: 'Interactive reaction curve simulator, lab protocols, and BibTeX citations.',
    nav: [
      { label: 'Lab & Protocols', section: 'primary' },
      { label: 'Peer Review', section: 'secondary' },
      { label: 'Citations', section: 'manage' },
    ],
  },
  'healthcare-medical': {
    brandName: 'CareBridge Clinic',
    tagline: 'Interactive vitals & symptom triage helper and patient intake queue (Sim).',
    nav: [
      { label: 'Triage & Intake', section: 'primary' },
      { label: 'Request Visit', section: 'secondary' },
      { label: 'Care Queue', section: 'manage' },
    ],
  },
  'fitness-nutrition': {
    brandName: 'VitalCore Training',
    tagline: 'Daily TDEE & macro split calculator, training modules, and certification quiz.',
    nav: [
      { label: 'Macros & Training', section: 'primary' },
      { label: 'Quiz', section: 'secondary' },
      { label: 'Badges', section: 'manage' },
    ],
  },
  'legal-services': {
    brandName: 'LexVault Practice',
    tagline: 'Interactive NDA clause builder, conflict checks, and matter workflow (Sim).',
    nav: [
      { label: 'NDA & Matters', section: 'primary' },
      { label: 'New Intake', section: 'secondary' },
      { label: 'Docket', section: 'manage' },
    ],
  },
  'government-civic': {
    brandName: 'CivicPulse 311',
    tagline: 'Municipal 311 service reporting, SLA lookup, and permit tracking (Sim).',
    nav: [
      { label: '311 & Permits', section: 'primary' },
      { label: 'Report Issue', section: 'secondary' },
      { label: 'City Queue', section: 'manage' },
    ],
  },
  'nonprofit-social-impact': {
    brandName: 'EarthRise Impact',
    tagline: 'Live campaign goal thermometer, impact calculator, and transparent pledges.',
    nav: [
      { label: 'Campaign & Pledge', section: 'primary' },
      { label: 'Fund Ledger', section: 'secondary' },
      { label: 'Impact Audit', section: 'manage' },
    ],
  },
  'religious-cultural': {
    brandName: 'Heritage Sanctuary',
    tagline: 'Cultural fellowship calendar, exhibition essays, and volunteer community.',
    nav: [
      { label: 'Programs & Essays', section: 'primary' },
      { label: 'Share Reflection', section: 'manage' },
      { label: 'Archive', section: 'secondary' },
    ],
  },
  'hr-workplace': {
    brandName: 'PeopleOps Hub',
    tagline: 'PTO accrual calculator, leave approvals, and employee onboarding pipeline.',
    nav: [
      { label: 'PTO & Directory', section: 'primary' },
      { label: 'Submit Request', section: 'secondary' },
      { label: 'HR Queue', section: 'manage' },
    ],
  },
  'events-ticketing': {
    brandName: 'StagePass Live',
    tagline: 'Venue tier seat picker, digital QR passes, and single-use gate scanner.',
    nav: [
      { label: 'Events & Seats', section: 'primary' },
      { label: 'My Passes', section: 'secondary' },
      { label: 'Gate Scanner', section: 'manage' },
    ],
  },
  'personal-professional': {
    brandName: 'Elena Vance Studio',
    tagline: 'Principal Systems Architect portfolio, career timeline, and project brief.',
    nav: [
      { label: 'Portfolio & CV', section: 'primary' },
      { label: 'Send Brief', section: 'secondary' },
      { label: 'Inquiries', section: 'manage' },
    ],
  },
  'design-architecture': {
    brandName: 'Atelier Monograph',
    tagline: 'Architectural works archive, spatial specs, and material specifications.',
    nav: [
      { label: 'Monographs', section: 'primary' },
      { label: 'New Study', section: 'manage' },
      { label: 'Archive', section: 'secondary' },
    ],
  },
  'home-local-services': {
    brandName: 'CraftPro Home Care',
    tagline: 'Instant repair cost estimator, technician time-slot booking, and status.',
    nav: [
      { label: 'Estimate & Book', section: 'primary' },
      { label: 'Appointments', section: 'secondary' },
      { label: 'Dispatch', section: 'manage' },
    ],
  },
  'fashion-beauty': {
    brandName: 'Maison Vespera',
    tagline: 'Editorial wardrobe & botanical skincare with fit guide and checkout.',
    nav: [
      { label: 'Collection', section: 'primary' },
      { label: 'Shopping Bag', section: 'secondary' },
      { label: 'Orders', section: 'orders' },
      { label: 'Lookbook Admin', section: 'manage' },
    ],
  },
  'weddings-personal-events': {
    brandName: 'Luminary Celebrations',
    tagline: 'Event itinerary, interactive guest RSVP with meal choices, and guestbook.',
    nav: [
      { label: 'Schedule & RSVP', section: 'primary' },
      { label: 'Edit Details', section: 'manage' },
      { label: 'History', section: 'secondary' },
    ],
  },
  'pet-animal-services': {
    brandName: 'PawHaven Care',
    tagline: 'Pet care profile selector, vet & grooming slot booking, and check-in.',
    nav: [
      { label: 'Services & Pets', section: 'primary' },
      { label: 'Appointments', section: 'secondary' },
      { label: 'Clinic Check-In', section: 'manage' },
    ],
  },
  'environment-sustainability': {
    brandName: 'TerraBalance Carbon',
    tagline: 'Scope 1–3 footprint calculator and serialized carbon credit retirement.',
    nav: [
      { label: 'Accounts & Offset', section: 'primary' },
      { label: 'Ledger', section: 'secondary' },
      { label: 'Retirements', section: 'manage' },
    ],
  },
  'hobbies-lifestyle': {
    brandName: 'Artisan Bakehouse & Shop',
    tagline: 'Interactive batch & unit ratio scaler, step timer, and maker community.',
    nav: [
      { label: 'Guides & Scaler', section: 'primary' },
      { label: 'Write Guide', section: 'manage' },
      { label: 'Revisions', section: 'secondary' },
    ],
  },
  'local-discovery-directories': {
    brandName: 'MetroSpot Local Guide',
    tagline: 'Curated neighborhood spots with Open Now, price tier, and rating filters.',
    nav: [
      { label: 'Explore Spots', section: 'primary' },
      { label: 'Add Spot', section: 'manage' },
      { label: 'Reports', section: 'secondary' },
    ],
  },
  'landing-pages-microsites': {
    brandName: 'LaunchPad Microsite',
    tagline: 'Product launch tour, pricing estimator, and viral referral waitlist.',
    nav: [
      { label: 'Launch & Waitlist', section: 'primary' },
      { label: 'Partner Inquiry', section: 'secondary' },
      { label: 'Lead Queue', section: 'manage' },
    ],
  },
  'saas-web-applications': {
    brandName: 'MetricPulse SaaS',
    tagline: 'Live MRR & cohort analytics, persistent feature flags, and API keys.',
    nav: [
      { label: 'Analytics & Flags', section: 'primary' },
      { label: 'API & Webhooks', section: 'secondary' },
      { label: 'Workspace', section: 'manage' },
    ],
  },
  'developer-platforms': {
    brandName: 'DevForge Cloud',
    tagline: 'Live API request playground, show-once SHA-256 keys, and HMAC webhooks.',
    nav: [
      { label: 'API Playground', section: 'primary' },
      { label: 'Keys & Webhooks', section: 'secondary' },
      { label: 'Docs', section: 'manage' },
    ],
  },
  'website-app-builders': {
    brandName: 'CanvasCraft Builder',
    tagline: 'Interactive visual section composer with live preview and HTML export.',
    nav: [
      { label: 'Visual Builder', section: 'primary' },
      { label: 'Assets & Drive', section: 'secondary' },
      { label: 'Publish', section: 'manage' },
    ],
  },
  'communication-collaboration': {
    brandName: 'ThreadSync Workspace',
    tagline: 'Multi-channel team messaging, threaded replies, and sprint task board.',
    nav: [
      { label: 'Channels & Tasks', section: 'primary' },
      { label: 'New Topic', section: 'manage' },
      { label: 'Moderation', section: 'secondary' },
    ],
  },
  'cloud-storage-files': {
    brandName: 'VaultDrive Cloud',
    tagline: 'Folder explorer, 100 MB workspace quota tracker, share links, and trash.',
    nav: [
      { label: 'My Drive', section: 'primary' },
      { label: 'API & Keys', section: 'secondary' },
      { label: 'Trash & Share', section: 'manage' },
    ],
  },
  'search-discovery-engines': {
    brandName: 'OmniIndex Search',
    tagline: 'Real-time cross-platform full-text search with faceted relevance scoring.',
    nav: [
      { label: 'Search Engine', section: 'primary' },
      { label: 'Index Tools', section: 'secondary' },
      { label: 'API', section: 'manage' },
    ],
  },
  'online-utilities-calculators': {
    brandName: 'CalcForge Workbench',
    tagline: 'Compound ROI, JSON validator, SHA-256 encoder, units, and entropy tools.',
    nav: [
      { label: 'Utilities Suite', section: 'primary' },
      { label: 'Saved Presets', section: 'secondary' },
      { label: 'API', section: 'manage' },
    ],
  },
  'maps-weather-geographic': {
    brandName: 'GeoPulse Atlas',
    tagline: 'Interactive coordinate map, Haversine distance calculator, and AQI feed.',
    nav: [
      { label: 'Live Map & AQI', section: 'primary' },
      { label: 'Stations', section: 'secondary' },
      { label: 'Geo API', section: 'manage' },
    ],
  },
  'cybersecurity-privacy': {
    brandName: 'SentinelGuard Security',
    tagline: 'Password & SSRF policy auditor, key revocation vault, and alerts (Sim).',
    nav: [
      { label: 'Security Auditor', section: 'primary' },
      { label: 'Key Vault', section: 'secondary' },
      { label: 'Policies', section: 'manage' },
    ],
  },
  'blockchain-web3': {
    brandName: 'ChainLedger Studio',
    tagline: 'Hash-linked block verifier, block miner, and DAO quorum voting (Sim).',
    nav: [
      { label: 'Chain & DAO', section: 'primary' },
      { label: 'Keys & Webhooks', section: 'secondary' },
      { label: 'Governance', section: 'manage' },
    ],
  },
};

export function seedInstanceData(db: WebverseDatabase, manifest: WebsiteManifest, cat: CategoryDefinition) {
  const now = new Date().toISOString();
  const id = manifest.id;

  // COMMERCE & AUCTION
  if (cat.engineMode === 'commerce' || cat.engineMode === 'auction') {
    const isAuction = cat.engineMode === 'auction';
    const domainItems: Record<string, Array<{ title: string; price: number; cat: string; desc: string; variants: string[] }>> = {
      'ecommerce-retail': [
        { title: 'Brushed Aluminum Studio Task Lamp', price: 18500, cat: 'Lighting', desc: 'Machined 6061 aluminum arm lamp with warm 2700K CRI-95 diffuser and weighted steel base.', variants: ['Brushed Silver', 'Anodized Charcoal', 'Warm Brass'] },
        { title: 'Travertine Desk Vessel', price: 6800, cat: 'Objects', desc: 'Hand-turned solid Italian travertine organizer with natural cork base.', variants: ['Sandstone', 'Slate Clay'] },
        { title: 'Modular Oak Monitor Riser', price: 14200, cat: 'Workspace', desc: 'Solid European white oak riser with concealed magnetic cable tray.', variants: ['Natural Oak', 'Smoked Walnut'] },
        { title: 'Double-Wall Ceramic Pour-Over Set', price: 7400, cat: 'Studio', desc: 'Thermal matte stoneware dripper and carafe for 500ml single-origin brews.', variants: ['Chalk White', 'Basalt Black'] },
      ],
      'marketplace-classifieds': [
        { title: 'Refurbished Leica M6 Film Body', price: 245000, cat: 'Cameras · Seller: Atelier Optics', desc: 'CLA serviced in 2026 with verified shutter speeds, light seals, and 90-day escrow.', variants: ['Black Chrome', 'Silver Chrome'] },
        { title: 'Herman Miller Aeron Size B', price: 62000, cat: 'Furniture · Seller: Studio Surplus', desc: 'Graphite pellicle mesh with PostureFit SL lumbar support. Local pickup or freight.', variants: ['Size B', 'Size C'] },
        { title: 'Custom Mechanical Keyboard 65%', price: 21500, cat: 'Hardware · Seller: Keycraft Lab', desc: 'Gasket-mount CNC aluminum chassis with lubed tactile switches and PBT keycaps.', variants: ['Linear Switch', 'Tactile Switch'] },
      ],
      'auctions-trading': [
        { title: 'Lot 01 · 1968 Chronograph Steel Watch', price: 420000, cat: 'Timepieces', desc: 'Original tritium dial with signed crown, Valjoux 72 movement, and archive extract.', variants: ['Verified Lot'] },
        { title: 'Lot 02 · Signed Dieter Rams Braun Poster', price: 85000, cat: 'Industrial Design', desc: 'Archival silkscreen exhibition print framed in museum UV glass.', variants: ['Verified Lot'] },
        { title: 'Lot 03 · First Edition Architecture Monograph', price: 32000, cat: 'Rare Books', desc: 'Numbered clothbound edition #142/500 in original linen slipcase.', variants: ['Verified Lot'] },
      ],
      'automotive-mobility': [
        { title: 'Vertex EV-4 Touring (380 mi Range)', price: 5490000, cat: 'Electric Vehicles · Dual Motor AWD', desc: '0–60 mph in 3.6s · 800V fast charge (10–80% in 18 min) · Glass panoramic roof.', variants: ['Glacier White / 20"', 'Obsidian / 21"', 'Sage Metallic / 20"'] },
        { title: 'Vertex EV-2 Urban Crossover', price: 3890000, cat: 'Electric Vehicles · RWD Long Range', desc: '315 mi EPA range · Heat pump standard · Wireless CarKey & NACS port.', variants: ['Slate Silver / 19"', 'Cobalt Blue / 19"'] },
        { title: 'Level 2 Wall Charger 48A', price: 64900, cat: 'Charging Hardware', desc: 'NEMA 14-50 or hardwired smart EVSE with solar surplus load balancing.', variants: ['NACS Connector', 'J1772 Connector'] },
      ],
      'agriculture-farming': [
        { title: 'Weekly Heritage Harvest CSA Box', price: 4400, cat: 'Seasonal Produce · Harvested Today', desc: '8 kg organic seasonal vegetables, heirloom greens, and orchard fruit.', variants: ['Family Box (8 kg)', 'Couple Box (4.5 kg)'] },
        { title: 'Raw Wildflower Comb Honey (1 kg)', price: 2800, cat: 'Apiary · Lot #26-04', desc: 'Unfiltered single-apiary spring wildflower harvest, tested <17.5% moisture.', variants: ['500g Jar', '1kg Jar'] },
        { title: 'Stone-Milled Khorasan Flour (5 kg)', price: 2200, cat: 'Grains · Protein 14.2%', desc: 'Freshly stone-milled heritage wheat for artisan sourdough and pasta.', variants: ['2kg Bag', '5kg Sack'] },
      ],
      'fashion-beauty': [
        { title: 'Heavyweight Selvedge Chore Coat', price: 26500, cat: 'Outerwear', desc: '14oz Japanese indigo shuttle-loom twill with corozo nut buttons.', variants: ['Size S', 'Size M', 'Size L', 'Size XL'] },
        { title: 'Botanical Barrier Repair Serum', price: 5800, cat: 'Skincare', desc: '5% ceramide + sugarcane squalane complex in UV-protective amber glass.', variants: ['30ml Dropper', '50ml Refill'] },
        { title: 'Merino Knit Ribbed Crewneck', price: 17500, cat: 'Knitwear', desc: '100% extra-fine RWS merino wool, seamless whole-garment knit.', variants: ['Oatmeal / S', 'Oatmeal / M', 'Charcoal / L'] },
      ],
    };

    const list = domainItems[cat.slug] || domainItems['ecommerce-retail'];
    list.forEach((item, idx) => {
      db.products.push({
        id: `prod_${cat.slug}_${idx + 1}_${id.slice(-4)}`,
        instanceId: id,
        title: item.title,
        sku: `${cat.slug.slice(0, 4).toUpperCase()}-${100 + idx}`,
        category: item.cat,
        priceCents: item.price,
        stock: isAuction ? 1 : 18 - idx * 3,
        sellerName: cat.slug === 'marketplace-classifieds' ? item.cat.split('Seller: ')[1] : manifest.name,
        description: item.desc,
        variants: item.variants,
        isAuction,
        currentBidCents: isAuction ? item.price : undefined,
        minIncrementCents: isAuction ? 5000 : undefined,
        highestBidder: isAuction ? 'Opening Reserve' : undefined,
        bidCount: isAuction ? 1 : undefined,
        endsAt: isAuction ? new Date(Date.now() + 86400000 * 2).toISOString() : undefined,
        createdAt: now,
      });
    });
  }

  // BOOKING
  if (cat.engineMode === 'booking') {
    const bookingSeed: Record<string, Array<{ name: string; cat: string; desc: string; dur: number; cap: number; price: number }>> = {
      'real-estate-property': [
        { name: '412 Cedar Ridge Pavilion — 3 Bed · 2.5 Bath · 2,640 sq ft', cat: 'For Sale · $1,480,000 · Waterfront', desc: 'Architectural concrete & western cedar residence with radiant floors and private dock.', dur: 45, cap: 2, price: 0 },
        { name: '88 Mercer Loft #4B — 2 Bed · 2 Bath · 1,420 sq ft', cat: 'For Lease · $4,200/mo · Downtown', desc: 'Corner industrial timber loft with 14ft ceilings, private terrace, and EV garage.', dur: 30, cap: 2, price: 0 },
        { name: '1904 Highland Rowhouse — 4 Bed · 3 Bath · 3,100 sq ft', cat: 'For Sale · $965,000 · Historic District', desc: 'Restored brick townhouse with chef kitchen, solar roof, and carriage house studio.', dur: 45, cap: 3, price: 0 },
      ],
      'travel-tourism': [
        { name: 'Fjord Horizon Glass Suite (Per Night)', cat: 'Boutique Stay · Breakfast Included', desc: 'Panoramic waterfront suite with private cedar sauna, heated slate floors, and kayak access.', dur: 1440, cap: 4, price: 34000 },
        { name: 'Coastal Architecture & Kayak Excursion', cat: 'Guided Tour · 3 Hours', desc: 'Small-group morning paddle across the inlet followed by studio lunch.', dur: 180, cap: 8, price: 11500 },
        { name: 'Alpine Ridge Timber Cabin (Per Night)', cat: 'Mountain Retreat · Ski-In', desc: 'Off-grid solar cabin with wood-burning stove and stargazing deck.', dur: 1440, cap: 6, price: 27500 },
      ],
      'food-hospitality': [
        { name: 'Main Dining Room — Chef Tasting Table', cat: 'Dinner Service · 6 Courses', desc: 'Seasonal open-hearth tasting menu with optional sommelier wine or botanical pairing.', dur: 120, cap: 6, price: 9500 },
        { name: 'Courtyard Patio Table', cat: 'Al Fresco Dining · À La Carte', desc: 'Heated stone courtyard seating for wood-fired flatbreads and seasonal small plates.', dur: 90, cap: 4, price: 0 },
        { name: 'Open Kitchen Counter Seat', cat: 'Chef Counter · 4 Seats', desc: 'Front-row counter overlooking the wood hearth and pastry plating station.', dur: 90, cap: 4, price: 12000 },
      ],
      'sports-recreation': [
        { name: 'Indoor Clay Tennis Court #1', cat: 'Racquet Sports · Singles/Doubles', desc: 'Championship LED-lit indoor red clay court with ball machine rental option.', dur: 60, cap: 4, price: 4500 },
        { name: 'Turf 7v7 Pitch — North Field', cat: 'Team Sports · Floodlit', desc: 'FIFA-grade synthetic turf with digital scoreboard and locker room access.', dur: 90, cap: 14, price: 16000 },
        { name: 'Olympic Lap Lane #3 (Morning Swim)', cat: 'Aquatics · 50m Pool', desc: 'Reserved lane slot with pace clock and deck locker access.', dur: 60, cap: 2, price: 2200 },
      ],
      'events-ticketing': [
        { name: 'Systems Engineering Summit — VIP Front Orchestra', cat: 'VIP Tier · Keynote + Speaker Lounge', desc: 'Reserved front-row seating, speaker dinner invite, and priority workshop track.', dur: 480, cap: 30, price: 34900 },
        { name: 'Systems Engineering Summit — General Admission', cat: 'Standard Tier · Main Hall + Tracks', desc: 'Full-day conference pass covering all technical sessions, expo, and lunch.', dur: 480, cap: 120, price: 19900 },
        { name: 'Distributed Ledger & Auth Hands-On Lab', cat: 'Workshop · 25 Seats Max', desc: '3-hour interactive architecture lab with guided live code review.', dur: 180, cap: 25, price: 7900 },
      ],
      'home-local-services': [
        { name: 'Deep Architectural Home Cleaning', cat: 'Residential Care · 2-Person Crew', desc: '3-hour eco-certified detail cleaning for hardwood, stone, and glass.', dur: 180, cap: 2, price: 16500 },
        { name: 'HVAC Seasonal Tune-Up & Filter Audit', cat: 'Mechanical · Certified Tech', desc: 'Heat-pump diagnostic, coil cleaning, MERV-13 filter check, and airflow report.', dur: 90, cap: 3, price: 11000 },
        { name: 'Licensed Electrical Panel & EV Inspection', cat: 'Electrical · Master Electrician', desc: 'Load calculation, breaker torque inspection, and 240V EV readiness check.', dur: 60, cap: 2, price: 13500 },
      ],
      'pet-animal-services': [
        { name: 'Annual Wellness & Vaccine Check', cat: 'Veterinary Clinic · Licensed DVM', desc: '30-minute physical exam, digital vaccine certificate, and nutrition review.', dur: 30, cap: 2, price: 7500 },
        { name: 'Full Coat Grooming & Spa Bath', cat: 'Pet Grooming · Fear-Free Certified', desc: 'Hypoallergenic oatmeal wash, blow-dry, brush-out, nail trim, and ear clean.', dur: 90, cap: 3, price: 8500 },
        { name: 'Supervised Daycare & Agility Session', cat: 'Daycare · Small/Large Zones', desc: 'Full-day climate-controlled play yard with midday rest and photo update.', dur: 480, cap: 10, price: 4800 },
      ],
    };

    const items = bookingSeed[cat.slug] || bookingSeed['travel-tourism'];
    const today = new Date().toISOString().slice(0, 10);
    items.forEach((r, idx) => {
      const resId = `res_${cat.slug}_${idx + 1}_${id.slice(-4)}`;
      db.bookingResources.push({
        id: resId,
        instanceId: id,
        name: r.name,
        category: r.cat,
        description: r.desc,
        durationMinutes: r.dur,
        capacityPerSlot: r.cap,
        priceCents: r.price,
        slots: ['09:00', '11:00', '14:00', '16:30', '19:00'],
      });
      if (idx === 0) {
        db.reservations.push({
          id: `bkg_${cat.slug}_1_${id.slice(-4)}`,
          instanceId: id,
          resourceId: resId,
          resourceName: r.name,
          userId: 'usr_demo_guest',
          guestName: 'Elena Vance',
          guestEmail: 'elena@example.org',
          date: today,
          slot: '11:00',
          partySize: 2,
          notes: 'Seeded confirmation example',
          ticketCode: `TKT-${cat.slug.slice(0, 3).toUpperCase()}-1042`,
          checkedIn: false,
          status: 'confirmed',
          createdAt: now,
        });
      }
    });
  }

  // CONTENT
  if (cat.engineMode === 'content') {
    const contentSeed: Record<string, Array<{ title: string; cat: string; body: string; tags: string[]; meta?: Record<string, string | number> }>> = {
      'news-journalism': [
        { title: 'Grid Operators Accelerate Open Telemetry Standards for 2027', cat: 'Lead Investigation · Technology Desk', body: 'Regional grid authorities announced a unified telemetry schema designed to lower outage detection latency below four seconds across municipal substations.\n\nIndependent engineering audits published Tuesday confirm that modular monolith controllers outperform fragmented microservices for deterministic failover during peak summer loads.', tags: ['Infrastructure', 'Telemetry', 'Verified'], meta: { readMin: 6, edition: 'Morning Print' } },
        { title: 'Municipal Transit Authority Releases Open Ridership Dataset', cat: 'Civic Desk', body: 'Five years of anonymized station turnstile metrics are now accessible under an open data license for urban planners, civic technologists, and university researchers.', tags: ['Transit', 'Open Data'], meta: { readMin: 4, edition: 'Civic Wire' } },
        { title: 'Coastal Timber Engineering Sets New Carbon-Negative Benchmark', cat: 'Architecture & Climate', body: 'Cross-laminated mass timber framing cuts structural embodied carbon by 48% compared to conventional poured-in-place commercial cores.', tags: ['Timber', 'Climate'], meta: { readMin: 5, edition: 'Special Report' } },
      ],
      'blogging-publishing': [
        { title: 'Why Modular Monoliths Beat Premature Microservices', cat: 'Systems Architecture', body: 'Before splitting a young product across twelve network hops, isolate your domains cleanly inside one deployable boundary.\n\nEnforcing module interfaces and tenant scoping gives you microservice clarity with single-process transactional reliability.', tags: ['Engineering', 'Systems'], meta: { readMin: 7 } },
        { title: 'Designing Calm Interfaces with Tabular Typography', cat: 'Design Systems', body: 'Numeric alignment, restrained 60-30-10 color budgets, and zero decorative pill clutter transform dense data tools into effortless workspaces.', tags: ['Typography', 'UI'], meta: { readMin: 5 } },
      ],
      'wiki-knowledge-bases': [
        { title: 'Authentication & Session Rotation Standard', cat: 'Security Docs', body: 'All platform endpoints verify HMAC-signed Bearer tokens held strictly in client memory. Password hashes use scrypt with 16-byte random salts and timing-safe comparison.\n\nEdit this page and save to inspect immutable revision diffs and one-click rollback.', tags: ['Security', 'Auth', 'SOP'] },
        { title: 'Multi-Tenant Instance Isolation Checklist', cat: 'Architecture Docs', body: 'Every domain collection scopes queries with instanceId. Never perform cross-tenant joins or expose draft content on unauthenticated endpoints.', tags: ['Multi-Tenancy', 'Database'] },
      ],
      'books-reading': [
        { title: 'Chapter 01 · The Cartographer of Concrete', cat: 'Serialized Novel', body: 'Rain glazed the limestone steps of the coastal pavilion as Mara unrolled the 1964 structural blueprints across the cedar drafting table.\n\nEvery load-bearing column was numbered in faded indigo ink—except column seven, which led nowhere on the ground plan. She traced the contour line with a brass divider, realizing the lower vault had been sealed before the harbor wall was poured.', tags: ['Chapter 1', 'Fiction'], meta: { readingMinutes: 8, chapter: 1 } },
        { title: 'Chapter 02 · Letters from the North Pier', cat: 'Serialized Novel', body: 'By dawn the tide had dropped four feet, exposing the cast-iron mooring rings bolted into the basalt shelf. Inside the surveyor logbook lay three telegrams dated October 1966.', tags: ['Chapter 2', 'Fiction'], meta: { readingMinutes: 6, chapter: 2 } },
      ],
      'photography-creative-media': [
        { title: 'Plate 01 · Concrete & Cedar at Golden Hour', cat: 'Architecture', body: 'Captured along the northern inlet just before sunset, isolating crisp cantilevered board-formed concrete planes against warm western red cedar.', tags: ['35mm', 'Architecture'], meta: { camera: 'Leica M11 · 35mm Summilux', aperture: 'f/2.0', shutter: '1/500s', iso: 100 } },
        { title: 'Plate 02 · Travertine & Brushed Steel Study', cat: 'Studio Still Life', body: 'North-facing window diffusion illuminating raw stone grain and anodized aluminum geometry.', tags: ['Studio', 'Minimal'], meta: { camera: 'Fujifilm GFX 100 · 80mm', aperture: 'f/4.0', shutter: '1/125s', iso: 160 } },
        { title: 'Plate 03 · Fog Line Over Harbor Bridges', cat: 'Documentary', body: 'Early marine inversion lifting across suspension cables at first light.', tags: ['Documentary', 'Monochrome'], meta: { camera: 'Hasselblad X2D · 55mm', aperture: 'f/5.6', shutter: '1/250s', iso: 64 } },
      ],
      'religious-cultural': [
        { title: 'Autumn Exhibition · Timber Joinery Without Nails', cat: 'Cultural Archive', body: 'Curated exhibition exploring centuries-old interlocking wood joints, accompanied by weekend craft demonstrations and oral history recordings.', tags: ['Exhibition', 'Heritage'] },
        { title: 'Sunday Gathering & Community Pantry Schedule', cat: 'Community Notice', body: 'Weekly fellowship at 10:00 AM in the Main Hall, followed by volunteer pantry assembly and communal lunch.', tags: ['Gathering', 'Service'] },
      ],
      'design-architecture': [
        { title: 'Monograph 12 · Inlet Cantilever Pavilion', cat: 'Built Work', body: 'A 2,400 sq ft coastal pavilion balancing board-formed architectural concrete against FSC-certified western red cedar and triple-glazed curtain walls.', tags: ['Residential', 'Concrete', 'Timber'], meta: { areaSqFt: 2400, year: 2026, location: 'Bainbridge Island, WA', material: 'Board-Formed Concrete & Cedar' } },
        { title: 'Monograph 09 · Courtyard Limestone Gallery', cat: 'Cultural Space', body: 'Daylit top-lit exhibition hall featuring honed limestone plinths and thermally broken bronze mullions.', tags: ['Gallery', 'Limestone'], meta: { areaSqFt: 4800, year: 2025, location: 'Portland, OR', material: 'Honed Limestone & Bronze' } },
      ],
      'weddings-personal-events': [
        { title: 'Weekend Schedule & Ceremony Details', cat: 'Event Guide', body: 'Friday Welcome Toast: 18:30 at the Harbor Conservatory.\nSaturday Ceremony & Dinner: 16:30 at the Cedar Pavilion.\nSunday Farewell Coffee: 09:30 in the Courtyard.\n\nUse the interactive RSVP card to confirm attendance and meal selection.', tags: ['Ceremony', 'RSVP', 'Travel'] },
        { title: 'Curated Home & Kyoto Rail Registry', cat: 'Gift Registry', body: 'Your presence is plenty. For guests asking, we have listed heirloom stoneware and our Kyoto rail fund.', tags: ['Registry', 'Travel'] },
      ],
      'hobbies-lifestyle': [
        { title: 'Overnight Country Sourdough Boule (Base 1x)', cat: 'Baking Recipe', body: 'Ingredients (per 1x loaf): 500g Bread Flour, 375g Water (75% hydration), 100g Active Levain, 10g Sea Salt.\n\nMethod: Autolyse flour and water 45 min, fold in levain and salt, perform 4 coil folds over 2 hours, cold retard 14 hours, bake at 245C in Dutch oven.', tags: ['Sourdough', 'Fermentation'], meta: { flourGrams: 500, waterGrams: 375, saltGrams: 10, baseServings: 1 } },
        { title: 'Joinery Workbench Step-by-Step Build', cat: 'Woodworking DIY', body: 'Materials (per 1x bench): 4x White Oak Legs (900mm), 1x Laminated Top (1800mm), 8x Drawbore Dowels.\n\nCut mortise & tenon joints, dry-fit square, glue up with drawbore pins, and finish with hardwax oil.', tags: ['Woodworking', 'DIY'], meta: { flourGrams: 4, waterGrams: 1800, saltGrams: 8, baseServings: 1 } },
      ],
    };

    const items = contentSeed[cat.slug] || contentSeed['blogging-publishing'];
    items.forEach((item, idx) => {
      db.contentItems.push({
        id: `cnt_${cat.slug}_${idx + 1}_${id.slice(-4)}`,
        instanceId: id,
        slug: item.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 48),
        title: item.title,
        category: item.cat,
        tags: item.tags,
        body: item.body,
        status: 'published',
        authorName: 'Editorial Lead',
        metadata: item.meta,
        revisions: [
          {
            version: 1,
            title: item.title,
            body: item.body,
            editorName: 'Editorial Lead',
            summary: 'Initial published revision',
            createdAt: now,
          },
        ],
        comments: [
          {
            id: `cmt_${idx}_1`,
            authorId: 'usr_demo_reader',
            authorName: 'Marcus Chen',
            body: 'Clear structure and thoughtful presentation — saved to my reading list.',
            createdAt: now,
          },
        ],
        createdAt: now,
        updatedAt: now,
      });
    });

    if (cat.slug === 'weddings-personal-events') {
      db.workspaceRecords.push(
        { id: `wrk_rsvp_1_${id.slice(-4)}`, instanceId: id, kind: 'rsvp', title: 'Clara & Liam Patel', payload: { guests: 2, meal: 'Herb-Roasted Salmon', attending: true, note: 'Cannot wait to celebrate!' }, createdAt: now, updatedAt: now },
        { id: `wrk_rsvp_2_${id.slice(-4)}`, instanceId: id, kind: 'rsvp', title: 'Devon Brooks', payload: { guests: 1, meal: 'Wild Mushroom Risotto (Vegan)', attending: true, note: 'Arriving Friday evening.' }, createdAt: now, updatedAt: now }
      );
    }
  }

  // COMMUNITY
  if (cat.engineMode === 'community') {
    const communitySeed: Record<string, Array<{ title: string; topic: string; body: string; score?: number; meta?: Record<string, string | number> }>> = {
      'social-networking': [
        { title: 'Shipping our new multi-tenant studio engine in TypeScript + Express', topic: 'Engineering', body: 'Moved from scattered config scripts to a single schema-validated manifest pipeline. Latency dropped and onboarding a new site type takes minutes.' },
        { title: 'Morning daylight setup at the studio desk', topic: 'Workspace', body: 'Keeping the desk minimal with warm oak, travertine, and zero notification clutter during deep work hours.' },
      ],
      'video-streaming': [
        { title: 'EP 04 · Designing Resilient Distributed Queues in 18 Minutes', topic: 'Systems Documentary', body: 'Deep dive into idempotency keys, backpressure queues, and dead-letter recovery patterns used in production payment pipelines.', meta: { duration: '18:24', quality: '4K HDR', channel: 'Systems Film Lab' } },
        { title: 'EP 03 · Inside Architectural Timber Fabrication', topic: 'Design Film', body: 'Following a 40-ton CNC cross-laminated timber span from sawmill CAD models to coastal crane assembly.', meta: { duration: '12:40', quality: '1080p60', channel: 'Atelier Cinema' } },
        { title: 'EP 02 · Live Workshop: Zero-Trust API Authentication', topic: 'Engineering Live', body: 'Step-by-step walk-through of scrypt password hashing, HMAC token verification, and RBAC route guards.', meta: { duration: '24:15', quality: '4K', channel: 'DevForge TV' } },
      ],
      'music-audio': [
        { title: 'Solstice Drift (Analog Rhodes & Tape Delay)', topic: 'Ambient · 92 BPM', body: 'Recorded live onto quarter-inch tape using warm electric piano chords and subtle granular shimmer.', meta: { bpm: 92, key: 'D Minor', freqBase: 293.66, duration: '03:48', artist: 'Kira Sato' } },
        { title: 'Northbound Pulse (Modular Synth Session)', topic: 'Electronic · 118 BPM', body: 'Polyrhythmic arpeggio clocked through a warm low-pass ladder filter.', meta: { bpm: 118, key: 'A Minor', freqBase: 220, duration: '04:12', artist: 'MonoCircuit' } },
        { title: 'Harbor Rain Acoustic Etude', topic: 'Acoustic · 76 BPM', body: 'Close-mic nylon guitar improvisation paired with distant coastal rain field recording.', meta: { bpm: 76, key: 'G Major', freqBase: 196, duration: '03:15', artist: 'Mateo Ruiz' } },
      ],
      'forums-communities': [
        { title: 'How do you prevent race conditions during concurrent checkout stock decrement?', topic: 'Backend Q&A', body: 'We are seeing occasional negative inventory under burst load when two shoppers buy the last item simultaneously. What pattern works reliably?' },
        { title: 'Best approach for immutable audit logs in modular monoliths?', topic: 'Architecture Q&A', body: 'Should domain services emit an internal event or write directly inside the transaction boundary?' },
      ],
      'reviews-comparisons': [
        { title: 'Studio Monitor Lamp Pro — 6-Month Precision Review', topic: 'Hardware', body: 'Pros: Zero PWM flicker, CRI 95 color accuracy, solid aluminum joint.\nCons: Weighted base occupies 14cm desk depth.\nVerdict: Best-in-class for drafting and color work.', score: 9.4 },
        { title: 'CloudPress CMS vs. SchemaFlow Studio', topic: 'Software', body: 'Pros: SchemaFlow handles multi-tenant RBAC natively without plugins.\nCons: Smaller third-party theme store.', score: 8.9 },
        { title: 'Acoustic Oak Desk Divider System', topic: 'Workspace', body: 'Pros: NRC 0.80 sound absorption and tool-free clamp.\nCons: Limited to 3cm desk thickness.', score: 8.6 },
      ],
      'gaming-esports': [
        { title: 'Grand Finals Series: Apex Five vs. Ironclad (BO5)', topic: 'Championship · Map 3 Live', body: 'Captains verified anti-cheat hashes. Current series tied 1–1 heading into Ascent.', meta: { teamA: 'Apex Five', teamB: 'Ironclad', scoreA: 1, scoreB: 1 } },
        { title: 'Season 8 Patch 8.4 Balance & Ranked ELO Reset', topic: 'Competitive Meta', body: 'Soft ELO compression begins Monday with duo-queue latency parity enabled.' },
      ],
      'dating-relationships': [
        { title: 'Weekend Farmers Market & Architecture Walk?', topic: 'Local Date Idea', body: 'Looking for someone who enjoys Saturday morning espresso, design museums, and cooking homemade pasta.', meta: { age: 29, city: 'Seattle · 3 km', matchPct: 94, interests: 'Architecture, Sourdough, Jazz' } },
        { title: 'Trail Run + Vinyl Listening Session', topic: 'Active & Music', body: 'Software engineer by day, amateur ceramicist and hi-fi vinyl nerd on weekends.', meta: { age: 31, city: 'Capitol Hill · 5 km', matchPct: 89, interests: 'Trail Running, Ceramics, Vinyl' } },
      ],
      'membership-subscription': [
        { title: '[Patron Exclusive] Complete Multi-Tenant Auth & RBAC Blueprints', topic: 'Patron Tier', body: 'Downloadable architecture checklist, token rotation sequence diagrams, and production rate-limiting thresholds.', meta: { tierRequired: 'patron' } },
        { title: '[Insider] Monthly Live Architecture Teardown Replay', topic: 'Insider Tier', body: '60-minute deep dive reviewing real database indexing improvements across 10M+ records.', meta: { tierRequired: 'insider' } },
        { title: '[Public] Welcome to the Engineering Guild', topic: 'Free Tier', body: 'Open community digest covering our upcoming monthly workshops and member spotlights.', meta: { tierRequired: 'free' } },
      ],
      'local-discovery-directories': [
        { title: 'Kestrel Roasters & Bakery', topic: 'Cafe · $$ · Open Now', body: 'Single-origin pour-overs, cardamom buns, step-free entrance, and fiber Wi-Fi with quiet acoustic paneling.', score: 9.2, meta: { priceTier: '$$', openNow: 'true', neighborhood: 'North District' } },
        { title: 'Harbor Architectural Bookshop', topic: 'Bookstore · $$ · Open Now', body: 'Independent design monographs, brass drafting stationery, and Friday evening talks.', score: 9.5, meta: { priceTier: '$$', openNow: 'true', neighborhood: 'Waterfront' } },
        { title: 'Nori & Ember Izakaya', topic: 'Dining · $$$ · Opens 17:00', body: 'Bincho charcoal skewers, house-fermented tare, and natural sake pairings.', score: 9.1, meta: { priceTier: '$$$', openNow: 'false', neighborhood: 'Midtown' } },
      ],
      'communication-collaboration': [
        { title: 'Release v2.4 Readiness & Deployment Checklist', topic: '#releases', body: 'All 7 integration suites passing. Staging verification complete ahead of 14:00 UTC cutover.' },
        { title: 'Design System Tabular Alignment Update', topic: '#design', body: 'Updated numeric tables across Commerce, Banking, and Analytics views with tabular-nums.' },
      ],
    };

    const posts = communitySeed[cat.slug] || communitySeed['social-networking'];
    posts.forEach((p, idx) => {
      const postId = `pst_${cat.slug}_${idx + 1}_${id.slice(-4)}`;
      db.communityPosts.push({
        id: postId,
        instanceId: id,
        authorId: 'usr_demo_member',
        authorName: idx === 0 ? 'Sora Takahashi' : idx === 1 ? 'Devon Brooks' : 'Elena Vance',
        title: p.title,
        body: p.body,
        topic: p.topic,
        ratingScore: p.score,
        metadata: p.meta,
        upvotes: 18 - idx * 4,
        voterIds: [],
        replies: [
          {
            id: `rpl_${postId}_1`,
            authorId: 'usr_demo_expert',
            authorName: 'Aria Patel',
            body: cat.slug === 'forums-communities'
              ? 'Use an atomic conditional update (stock >= requestedQty) combined with an Idempotency-Key so retries never double-decrement.'
              : 'Great breakdown — appreciate the real numbers and clear notes.',
            upvotes: 6,
            isAccepted: cat.slug === 'forums-communities' && idx === 0,
            createdAt: now,
          },
        ],
        acceptedReplyId: cat.slug === 'forums-communities' && idx === 0 ? `rpl_${postId}_1` : undefined,
        createdAt: now,
      });
    });

    if (cat.slug === 'gaming-esports') {
      db.workspaceRecords.push(
        { id: `wrk_esp_1_${id.slice(-4)}`, instanceId: id, kind: 'esports_match', title: 'Semifinal A · Apex Five vs Nova Core', payload: { round: 'Semifinals', teamA: 'Apex Five', scoreA: 2, teamB: 'Nova Core', scoreB: 0, winner: 'Apex Five' }, createdAt: now, updatedAt: now },
        { id: `wrk_esp_2_${id.slice(-4)}`, instanceId: id, kind: 'esports_match', title: 'Semifinal B · Ironclad vs Valkyrie', payload: { round: 'Semifinals', teamA: 'Ironclad', scoreA: 2, teamB: 'Valkyrie', scoreB: 1, winner: 'Ironclad' }, createdAt: now, updatedAt: now },
        { id: `wrk_esp_3_${id.slice(-4)}`, instanceId: id, kind: 'esports_match', title: 'Grand Final · Apex Five vs Ironclad', payload: { round: 'Grand Final', teamA: 'Apex Five', scoreA: 1, teamB: 'Ironclad', scoreB: 1, winner: 'Live' }, createdAt: now, updatedAt: now }
      );
    }

    if (cat.slug === 'communication-collaboration') {
      db.workspaceRecords.push(
        { id: `wrk_msg_1_${id.slice(-4)}`, instanceId: id, kind: 'channel_msg', title: 'Maya Lin', payload: { channel: '#engineering', text: 'Idempotency middleware deployed to staging — zero duplicate writes in load test.' }, createdAt: now, updatedAt: now },
        { id: `wrk_msg_2_${id.slice(-4)}`, instanceId: id, kind: 'channel_msg', title: 'Kenji Sato', payload: { channel: '#design', text: 'Updated spacing tokens on the mobile checkout drawer.' }, createdAt: now, updatedAt: now },
        { id: `wrk_tsk_1_${id.slice(-4)}`, instanceId: id, kind: 'sprint_task', title: 'Ship OpenAPI 3.1 schema validator', payload: { assignee: 'Maya Lin', priority: 'High', status: 'in_progress' }, createdAt: now, updatedAt: now },
        { id: `wrk_tsk_2_${id.slice(-4)}`, instanceId: id, kind: 'sprint_task', title: 'Audit tenant scoping on all 60 categories', payload: { assignee: 'Alex Rivera', priority: 'Urgent', status: 'done' }, createdAt: now, updatedAt: now }
      );
    }

    if (cat.slug === 'dating-relationships') {
      db.workspaceRecords.push(
        { id: `wrk_dat_1_${id.slice(-4)}`, instanceId: id, kind: 'dating_profile', title: 'Clara Lindholm, 28', payload: { city: 'Fremont · 2 km', bio: 'Industrial designer who bakes cardamom buns and restores vintage film cameras.', interests: ['Design', 'Film Photography', 'Espresso'], compatibility: 95, status: 'pending' }, createdAt: now, updatedAt: now },
        { id: `wrk_dat_2_${id.slice(-4)}`, instanceId: id, kind: 'dating_profile', title: 'Julian Park, 31', payload: { city: 'Capitol Hill · 4 km', bio: 'Acoustic engineer & weekend sailor. Always down for ramen or live jazz.', interests: ['Sailing', 'Jazz', 'Ramen'], compatibility: 91, status: 'liked' }, createdAt: now, updatedAt: now },
        { id: `wrk_dat_3_${id.slice(-4)}`, instanceId: id, kind: 'dating_profile', title: 'Nora Alverez, 27', payload: { city: 'Ballard · 5 km', bio: 'Botanical illustrator & trail runner training for a coastal half-marathon.', interests: ['Illustration', 'Trail Running', 'Botany'], compatibility: 88, status: 'pending' }, createdAt: now, updatedAt: now }
      );
    }
  }

  // EDUCATION
  if (cat.engineMode === 'education') {
    const courseId = `crs_${cat.slug}_1_${id.slice(-4)}`;
    const courseTitle =
      cat.slug === 'research-science'
        ? 'Reproducible Open-Science Methods & Enzyme Kinetics'
        : cat.slug === 'fitness-nutrition'
          ? 'Foundations of Progressive Strength & Macro Planning'
          : 'Distributed Systems & Modular Web Architecture';
    db.courses.push({
      id: courseId,
      instanceId: id,
      title: courseTitle,
      instructor: 'Dr. Nadia Lindqvist',
      level: 'Intermediate',
      description: 'Structured curriculum with interactive lessons, progress checkpoints, server-graded assessment, and verifiable completion certificates.',
      passingScorePercent: 66,
      lessons: [
        {
          id: `${courseId}_l1`,
          title: '01. Core Principles & Domain Boundaries',
          durationMin: 18,
          summary: 'Establish clear contracts, validation boundaries, and deterministic state transitions.',
          content: 'Every robust system separates domain invariants from transport layers. By scoping state explicitly and validating inputs at the boundary, teams avoid silent corruption.',
        },
        {
          id: `${courseId}_l2`,
          title: '02. Idempotency, Integrity & Verification',
          durationMin: 24,
          summary: 'Guard critical mutations against duplicate submissions and unauthorized cross-tenant reads.',
          content: 'Using idempotency keys, server-side calculations, and role checks ensures predictable behavior under retries and concurrent requests.',
        },
        {
          id: `${courseId}_l3`,
          title: '03. Testing Critical Workflows End-to-End',
          durationMin: 20,
          summary: 'Verify unit invariants, API authorization rejections, and real user flows.',
          content: 'Negative security tests—confirming that unauthorized callers receive 401/403 and double-bookings fail—are just as critical as happy-path tests.',
        },
      ],
      quiz: [
        {
          id: `${courseId}_q1`,
          prompt: 'Where should pricing, grading answers, and permission checks be enforced?',
          options: ['Only in browser React state', 'Strictly on the server', 'Inside CSS stylesheets'],
          correctIndex: 1,
        },
        {
          id: `${courseId}_q2`,
          prompt: 'What prevents duplicate charges or double transfers on network retries?',
          options: ['Idempotency keys', 'Longer button labels', 'Client timeouts'],
          correctIndex: 0,
        },
        {
          id: `${courseId}_q3`,
          prompt: 'Why should every tenant query scope by instanceId?',
          options: ['To make URLs longer', 'To prevent cross-tenant data leaks', 'To skip input validation'],
          correctIndex: 1,
        },
      ],
    });
  }

  // FINANCE
  if (cat.engineMode === 'finance') {
    const acc1 = `acc_${cat.slug}_1_${id.slice(-4)}`;
    const acc2 = `acc_${cat.slug}_2_${id.slice(-4)}`;
    const isCarbon = cat.slug === 'environment-sustainability';
    const isNonprofit = cat.slug === 'nonprofit-social-impact';
    const isEnergy = cat.slug === 'energy-utilities';
    db.financeAccounts.push(
      {
        id: acc1,
        instanceId: id,
        accountNumber: 'SIM-1001-8840',
        label: isCarbon
          ? 'Operating Sustainability Pool'
          : isNonprofit
            ? 'Annual Relief Campaign Fund'
            : isEnergy
              ? 'Grid Utility Auto-Pay Balance'
              : 'Primary Operating Checking (Sim)',
        type: 'checking',
        balanceCents: 1250000,
        currency: 'USD',
      },
      {
        id: acc2,
        instanceId: id,
        accountNumber: 'SIM-2004-3912',
        label: isCarbon
          ? 'Verified Reforestation Offset Pool'
          : isNonprofit
            ? 'Clean Water Grant Reserve'
            : isEnergy
              ? 'Solar Feed-In Credit Reserve'
              : 'Treasury Reserve Savings (Sim)',
        type: isCarbon ? 'offset_pool' : 'savings',
        balanceCents: 480000,
        currency: 'USD',
      }
    );
    db.financeLedger.push({
      id: `ldg_${cat.slug}_1_${id.slice(-4)}`,
      instanceId: id,
      fromAccountId: acc1,
      fromLabel: isCarbon ? 'Operating Sustainability Pool' : isNonprofit ? 'Annual Relief Campaign Fund' : 'Primary Operating Checking (Sim)',
      toAccountId: acc2,
      toLabel: isCarbon ? 'Verified Reforestation Offset Pool' : isNonprofit ? 'Clean Water Grant Reserve' : 'Treasury Reserve Savings (Sim)',
      amountCents: 50000,
      memo: isEnergy ? 'Monthly rooftop solar net-metering settlement' : 'Initial simulated reserve allocation',
      createdAt: now,
    });
    db.financeBudgets.push(
      { id: `bdg_${cat.slug}_1`, instanceId: id, category: isCarbon ? 'Scope 2 Grid Offsets' : isEnergy ? 'Peak Evening Grid Draw' : 'Infrastructure & Operations', limitCents: 300000, spentCents: 142000 },
      { id: `bdg_${cat.slug}_2`, instanceId: id, category: isNonprofit ? 'Field Relief Logistics' : isEnergy ? 'Off-Peak EV Charging' : 'Program Reserves', limitCents: 200000, spentCents: 85000 }
    );
    if (cat.slug === 'insurance') {
      db.insuranceClaims.push({
        id: `clm_${cat.slug}_1_${id.slice(-4)}`,
        instanceId: id,
        policyNumber: 'POL-SIM-90421',
        claimantName: 'Jordan Mercer',
        incidentType: 'Windshield & Sensor Calibration',
        amountCents: 145000,
        description: 'Highway gravel impact requiring OEM acoustic glass and ADAS recalibration.',
        status: 'under_review',
        createdAt: now,
      });
    }
    if (isCarbon) {
      db.carbonRetirements.push({
        id: `crb_${cat.slug}_1_${id.slice(-4)}`,
        instanceId: id,
        serialCode: 'VCS-SIM-2026-00419',
        projectName: 'Pacific Coastal Kelp & Peatland Restoration',
        tonnesCo2e: 12.5,
        beneficiaryName: 'Webverse Demo Studio',
        createdAt: now,
      });
    }
    if (isNonprofit) {
      db.workspaceRecords.push(
        { id: `wrk_don_1_${id.slice(-4)}`, instanceId: id, kind: 'donor_pledge', title: 'Elena Vance', payload: { amountUsd: 250, program: 'Clean Water Wells', note: 'In support of coastal watershed recovery.' }, createdAt: now, updatedAt: now },
        { id: `wrk_don_2_${id.slice(-4)}`, instanceId: id, kind: 'donor_pledge', title: 'Northstar Studio Team', payload: { amountUsd: 1200, program: 'Community Solar Microgrids', note: 'Q4 team matching gift.' }, createdAt: now, updatedAt: now }
      );
    }
  }

  // OPERATIONS
  if (cat.engineMode === 'operations') {
    const opsSeed: Record<string, Array<{ title: string; cat: string; prio: 'low' | 'medium' | 'high' | 'urgent'; details: string; status: 'new' | 'in_review' | 'approved' | 'in_progress' | 'completed' }>> = {
      'business-corporate': [
        { title: 'Cloud FinOps & Modular Monolith Migration Advisory', cat: 'Enterprise Strategy · $45k Engagement', prio: 'high', details: '6-week architecture review covering 4 core services and zero-downtime DB cutover.', status: 'in_review' },
        { title: 'SOC-2 Type II Readiness & RBAC Audit', cat: 'Security Governance', prio: 'medium', details: 'Role matrix review, audit log retention policy, and key rotation runbooks.', status: 'approved' },
      ],
      'jobs-recruitment': [
        { title: 'Senior Full-Stack Systems Engineer — Platform Core', cat: 'Engineering · Remote · $175k–$205k', prio: 'high', details: 'Candidate: Priya Nair · 7 yrs TypeScript, Node.js, PostgreSQL, distributed queues, React.', status: 'in_review' },
        { title: 'Staff Product Designer — Design Systems', cat: 'Design · Hybrid · $165k–$190k', prio: 'medium', details: 'Candidate: Lukas Weber · Built multi-brand component libraries and WCAG AA systems.', status: 'approved' },
        { title: 'Applied Security Engineer — AppSec & Auth', cat: 'Security · Remote · $185k–$220k', prio: 'urgent', details: 'Lead threat modeling, OAuth/OIDC flows, and automated CI security gates.', status: 'new' },
      ],
      'construction-engineering': [
        { title: 'RFI #104 · Glulam Beam Bearing Plate Detail at Grid C4', cat: 'Structural Timber · Zone B', prio: 'high', details: 'Requesting structural stamp on 12mm galvanized knife plate bolt spacing before crane set.', status: 'in_review' },
        { title: 'Milestone Inspection · Post-Tensioned Podium Slab', cat: 'Concrete Pour · Level 2', prio: 'urgent', details: 'Rebar spacing & tendon profile inspection scheduled 07:30 Thursday.', status: 'in_progress' },
      ],
      'logistics-transportation': [
        { title: 'AWB-884120 · Cold-Chain Medical Supplies Pallet', cat: 'Air Freight · Seattle -> Portland · 420 kg', prio: 'urgent', details: 'Temperature-monitored 2–8C crate · Hub scan verified at Tacoma Depot.', status: 'in_progress' },
        { title: 'AWB-884155 · Studio Furniture Crated Delivery', cat: 'Ground LTL · 180 kg', prio: 'medium', details: 'White-glove liftgate dock pickup confirmed for 09:00 window.', status: 'new' },
      ],
      'advertising-marketing': [
        { title: 'Q4 Product Launch Search + LinkedIn Demand Campaign', cat: 'Paid Acquisition · $18,000 Budget', prio: 'high', details: 'Variant B headline ("Ship Real Web Apps 4x Faster") leading at 3.8% CTR.', status: 'in_progress' },
        { title: 'Developer Benchmark Whitepaper Lead Funnel', cat: 'Content Syndication', prio: 'medium', details: 'Targeting 450 MQLs at $32 target CPA.', status: 'approved' },
      ],
      'healthcare-medical': [
        { title: 'Outpatient Follow-Up: Seasonal Respiratory Check (Sim)', cat: 'Pulmonology Intake', prio: 'medium', details: 'Simulated intake: mild cough 4 days, vitals normal (98.4F, 72 bpm), requesting telehealth consult.', status: 'in_review' },
        { title: 'Annual Preventive Lab Panel Order (Sim)', cat: 'Primary Care', prio: 'low', details: 'Routine lipid and metabolic screening order queued for review.', status: 'approved' },
      ],
      'legal-services': [
        { title: 'Mutual NDA & IP Assignment — Horizon Robotics', cat: 'Commercial Contracts · Matter #LX-402', prio: 'high', details: 'Conflict check cleared. Standard 3-year confidentiality term and Delaware venue.', status: 'in_review' },
        { title: 'Series Seed Delaware Charter & Option Pool Filing', cat: 'Corporate Governance', prio: 'medium', details: 'Board consent drafted and awaiting founder electronic signatures.', status: 'approved' },
      ],
      'government-civic': [
        { title: '311 Report: Streetlight Outage at 4th & Pine', cat: 'Public Works · District 3 · SLA 48h', prio: 'high', details: 'Corner luminaire #SL-409 unlit for two nights near elementary school crosswalk.', status: 'in_progress' },
        { title: 'Neighborhood Block Market Permit #26-88', cat: 'City Clerk · Saturday Permit', prio: 'medium', details: 'Community harvest market 09:00–15:00 with 12 local vendors and acoustic trio.', status: 'in_review' },
      ],
      'hr-workplace': [
        { title: 'PTO Request: Dec 14–18 (5 Days Annual Leave)', cat: 'Engineering Dept · 14 Days Remaining', prio: 'medium', details: 'Primary on-call rotation handed over to Marcus Chen.', status: 'new' },
        { title: 'New Hire Hardware & IAM Onboarding — Aria Kim', cat: 'People Ops & IT', prio: 'high', details: 'Workstation shipped; SSO, GitHub org, and VPN profiles provisioned.', status: 'in_progress' },
      ],
      'personal-professional': [
        { title: 'Principal Architecture Advisory — Fintech Core', cat: 'Consulting Brief · Q1 Availability', prio: 'high', details: '6-week fractional systems architect engagement for double-entry ledger scaling.', status: 'in_review' },
        { title: 'Keynote Invitation · Systems Design Conf 2027', cat: 'Speaking', prio: 'medium', details: '45-minute keynote on schema-driven multi-tenant platforms.', status: 'approved' },
      ],
      'landing-pages-microsites': [
        { title: 'Enterprise Pilot Request — Northstar Labs (120 Seats)', cat: 'Enterprise Inquiry', prio: 'high', details: 'Requesting SSO + custom domain launch sandbox for Q1 team rollout.', status: 'in_review' },
      ],
    };

    const items = opsSeed[cat.slug] || opsSeed['business-corporate'];
    items.forEach((it, idx) => {
      db.opsItems.push({
        id: `ops_${cat.slug}_${idx + 1}_${id.slice(-4)}`,
        instanceId: id,
        referenceCode: `${cat.slug.slice(0, 3).toUpperCase()}-${2040 + idx}`,
        title: it.title,
        category: it.cat,
        priority: it.prio,
        requesterName: idx === 0 ? 'Claire Donovan' : 'Samir Kulkarni',
        requesterEmail: idx === 0 ? 'claire@example.org' : 'samir@example.org',
        details: it.details,
        status: it.status,
        assignee: 'Operations Lead',
        createdAt: now,
        updatedAt: now,
      });
    });

    if (cat.slug === 'landing-pages-microsites') {
      db.waitlist.push(
        { id: `wl_${id}_1`, instanceId: id, email: 'alex.rivera@example.org', name: 'Alex Rivera', referralCode: 'WV-ALEX01', referralCount: 4, createdAt: now },
        { id: `wl_${id}_2`, instanceId: id, email: 'nina.cho@example.org', name: 'Nina Cho', referralCode: 'WV-NINA02', referredByCode: 'WV-ALEX01', referralCount: 1, createdAt: now }
      );
    }
  }

  // PLATFORM TECH
  if (cat.engineMode === 'platform') {
    db.apiKeys.push({
      id: `key_${cat.slug}_1_${id.slice(-4)}`,
      instanceId: id,
      name: 'Production Read/Write Integration',
      prefix: 'wv_live_9f2a',
      keyHash: sha256Hex(`demo_seeded_${id}`),
      scopes: ['registry:read', 'instances:write', 'webhooks:dispatch'],
      revoked: false,
      createdAt: now,
    });
    db.webhookLogs.push({
      id: `whk_${cat.slug}_1_${id.slice(-4)}`,
      instanceId: id,
      event: 'instance.published',
      targetUrl: 'https://hooks.example.org/webverse-events',
      signature: sha256Hex('seeded-webhook-payload').slice(0, 32),
      statusCode: 200,
      createdAt: now,
    });
    db.driveFiles.push(
      { id: `drv_${cat.slug}_1_${id.slice(-4)}`, instanceId: id, name: 'architecture-manifest-v1.json', folder: '/specs', mimeType: 'application/json', sizeKb: 42, trashed: false, createdAt: now },
      { id: `drv_${cat.slug}_2_${id.slice(-4)}`, instanceId: id, name: 'q4-security-checklist.pdf', folder: '/compliance', mimeType: 'application/pdf', sizeKb: 640, trashed: false, createdAt: now },
      { id: `drv_${cat.slug}_3_${id.slice(-4)}`, instanceId: id, name: 'brand-assets-kit.zip', folder: '/projects', mimeType: 'application/zip', sizeKb: 4280, trashed: false, createdAt: now }
    );
    db.utilityPresets.push({
      id: `prs_${cat.slug}_1_${id.slice(-4)}`,
      instanceId: id,
      toolSlug: 'compound-roi',
      name: '5-Year SaaS Growth Projection',
      inputJson: JSON.stringify({ principal: 25000, annualRatePct: 8.5, years: 5 }),
      outputSummary: 'Future Value: $37,591.42 (+50.37%)',
      createdAt: now,
    });
    db.geoFeatures.push(
      { id: `geo_${cat.slug}_1`, instanceId: id, name: 'Seattle Waterfront Station', kind: 'station', lat: 47.6062, lng: -122.3321, tempC: 11.4, aqi: 24, notes: 'Clear marine layer · Wind 9 km/h NW' },
      { id: `geo_${cat.slug}_2`, instanceId: id, name: 'Portland Riverfront Hub', kind: 'station', lat: 45.5152, lng: -122.6784, tempC: 13.8, aqi: 29, notes: 'Partly cloudy · Humidity 68%' },
      { id: `geo_${cat.slug}_3`, instanceId: id, name: 'Vancouver Harbor Buoy', kind: 'waypoint', lat: 49.2827, lng: -123.1207, tempC: 9.6, aqi: 19, notes: 'Crisp coastal air · Visibility 16 km' }
    );

    const genesisPrev = '0'.repeat(64);
    const genesisTxs = [{ id: 'tx_genesis_0', from: '0xPROTOCOL', to: '0xTREASURY', amount: 10000, memo: 'Genesis treasury mint (Sim)' }];
    const genesisHash = sha256Hex(JSON.stringify({ index: 0, prevHash: genesisPrev, transactions: genesisTxs }));
    const block1Txs = [{ id: 'tx_sim_101', from: '0xTREASURY', to: '0xBUILDER_A', amount: 250, memo: 'Open-source grant disbursement (Sim)' }];
    const block1Hash = sha256Hex(JSON.stringify({ index: 1, prevHash: genesisHash, transactions: block1Txs }));

    db.chainBlocks.push(
      { index: 0, instanceId: id, timestamp: now, prevHash: genesisPrev, hash: genesisHash, transactions: genesisTxs },
      { index: 1, instanceId: id, timestamp: now, prevHash: genesisHash, hash: block1Hash, transactions: block1Txs }
    );
    db.daoProposals.push(
      {
        id: `dao_${cat.slug}_1_${id.slice(-4)}`,
        instanceId: id,
        title: 'WVP-04: Allocate 2,000 Sim-Tokens to Security Audit Bounties',
        summary: 'Establishes a community-reviewed verification reward pool for new category plugins.',
        votesFor: 18,
        votesAgainst: 3,
        quorum: 25,
        voterIds: [],
        status: 'active',
        createdAt: now,
      },
      {
        id: `dao_${cat.slug}_2_${id.slice(-4)}`,
        instanceId: id,
        title: 'WVP-05: Standardize OpenAPI 3.1 Schema Validation Gate',
        summary: 'Requires machine-readable request/response examples for every domain router.',
        votesFor: 27,
        votesAgainst: 2,
        quorum: 25,
        voterIds: [],
        status: 'passed',
        createdAt: now,
      }
    );

    if (cat.slug === 'saas-web-applications') {
      db.workspaceRecords.push(
        { id: `wrk_flg_1_${id.slice(-4)}`, instanceId: id, kind: 'feature_flag', title: 'enforce_sso_saml', payload: { label: 'Enforce SAML SSO for Workspace Members', rolloutPct: 100, enabled: true }, createdAt: now, updatedAt: now },
        { id: `wrk_flg_2_${id.slice(-4)}`, instanceId: id, kind: 'feature_flag', title: 'realtime_audit_stream', payload: { label: 'Real-Time Webhook Audit Streaming', rolloutPct: 75, enabled: true }, createdAt: now, updatedAt: now },
        { id: `wrk_flg_3_${id.slice(-4)}`, instanceId: id, kind: 'feature_flag', title: 'usage_based_overage_alerts', payload: { label: 'Automated Billing Threshold Alerts', rolloutPct: 40, enabled: false }, createdAt: now, updatedAt: now }
      );
    }

    if (cat.slug === 'website-app-builders') {
      db.workspaceRecords.push({
        id: `wrk_bld_1_${id.slice(-4)}`,
        instanceId: id,
        kind: 'builder_layout',
        title: 'SaaS Product Landing Draft',
        payload: {
          accentColor: '#2563eb',
          sections: [
            { id: 'sec_hero', type: 'hero', heading: 'Build faster with modular engineering blocks', body: 'Deploy schema-validated workflows, real databases, and responsive layouts in minutes.', cta: 'Start Free Trial' },
            { id: 'sec_feat', type: 'features', heading: 'Engineered for Production Scale', body: 'Role-based security · Atomic transactions · Multi-tenant isolation', cta: 'Explore Docs' },
            { id: 'sec_price', type: 'pricing', heading: 'Transparent Seat Pricing', body: 'Starter $0/mo · Growth $49/mo · Enterprise Custom SLA', cta: 'Choose Plan' },
          ],
        },
        createdAt: now,
        updatedAt: now,
      });
    }
  }
}

export function seedAllCategories(db: WebverseDatabase) {
  const now = new Date().toISOString();

  CATEGORY_REGISTRY.forEach((cat) => {
    const firstSubtype = cat.subtypes[0];
    const identity = BRAND_IDENTITIES[cat.slug];
    const slug = `demo-${cat.slug}`;
    const manifest: WebsiteManifest = {
      id: `inst_${cat.id}`,
      slug,
      name: identity?.brandName || `${cat.name} Studio`,
      tagline: identity?.tagline || firstSubtype?.summary || cat.description,
      categoryId: cat.id,
      categorySlug: cat.slug,
      subtypeSlug: firstSubtype?.slug || cat.slug,
      engineMode: cat.engineMode,
      status: 'published',
      ownerId: 'platform',
      isDemo: true,
      branding: { ...cat.defaultTheme },
      navigation: identity?.nav || [
        { label: 'Overview', section: 'primary' },
        { label: 'Workspace', section: 'secondary' },
        { label: 'Manage', section: 'manage' },
      ],
      enabledModules: [...cat.sharedModulesRequired],
      roles: cat.coreUserRoles.map((r) => ({
        role: r,
        permissions: r === 'admin' || r.includes('admin') ? ['*'] : ['read', 'create_own'],
      })),
      settings: {
        allowGuestActions: true,
        simulationNotice: cat.regulatedSimulation,
        currency: 'USD',
        timezone: 'America/Los_Angeles',
        locale: 'en-US',
      },
      createdAt: now,
      updatedAt: now,
    };

    db.instances.push(manifest);
    seedInstanceData(db, manifest, cat);
  });

  db.auditLogs.push({
    id: 'aud_bootstrap_01',
    instanceId: 'platform',
    actorId: 'system',
    actorEmail: 'system@webverse.dev',
    action: 'PLATFORM_BOOTSTRAP',
    resourceType: 'registry',
    resourceId: 'all-60-categories',
    summary: 'Initialized 60 website category blueprints and domain-authentic live websites.',
    createdAt: now,
  });
}
