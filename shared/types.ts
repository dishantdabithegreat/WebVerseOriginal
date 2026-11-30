export type CategoryGroup =
  | 'Business and Commerce'
  | 'Content and Entertainment'
  | 'Education, Health and Public Services'
  | 'Personal and Specialized Services'
  | 'Software and Technical Platforms';

export type SharedModuleId =
  | 'identity'
  | 'commerce'
  | 'booking'
  | 'content'
  | 'community'
  | 'media'
  | 'search'
  | 'communication'
  | 'operations';

export type EngineMode =
  | 'commerce'
  | 'auction'
  | 'booking'
  | 'content'
  | 'community'
  | 'education'
  | 'finance'
  | 'operations'
  | 'platform';

export type ImplementationComplexity = 'basic' | 'intermediate' | 'advanced';

export type ImplementationStatus = 'planned' | 'spec-ready' | 'in-progress' | 'mvp' | 'verified';

export interface SubtypeDefinition {
  slug: string;
  name: string;
  summary: string;
  complexity: ImplementationComplexity;
  highlightWorkflow: string;
}

export interface CategoryDefinition {
  id: string;
  number: number;
  slug: string;
  name: string;
  group: CategoryGroup;
  complexity: ImplementationComplexity;
  engineMode: EngineMode;
  regulatedSimulation: boolean;
  description: string;
  subtypes: SubtypeDefinition[];
  targetUsers: string[];
  coreUserRoles: string[];
  primaryFeatures: string[];
  businessWorkflows: string[];
  databaseEntities: string[];
  apiRequirements: string[];
  frontendPageRequirements: string[];
  sharedModulesRequired: SharedModuleId[];
  domainSpecificModules: string[];
  securityConsiderations: string[];
  testingRequirements: string[];
  implementationStatus: ImplementationStatus;
  documentation: string;
  workingDemoReference: string;
  defaultTheme: {
    primaryColor: string;
    surfaceColor: string;
    fontFamily: 'Plus Jakarta Sans' | 'DM Sans' | 'JetBrains Mono';
    heroImage?: string;
  };
}

export interface WebsiteNavItem {
  label: string;
  section: string;
}

export interface WebsiteRoleConfig {
  role: string;
  permissions: string[];
}

export interface WebsiteManifest {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  categoryId: string;
  categorySlug: string;
  subtypeSlug: string;
  engineMode: EngineMode;
  status: 'draft' | 'published' | 'archived';
  ownerId: string;
  isDemo: boolean;
  branding: {
    primaryColor: string;
    surfaceColor: string;
    fontFamily: string;
    heroImage?: string;
  };
  navigation: WebsiteNavItem[];
  enabledModules: SharedModuleId[];
  roles: WebsiteRoleConfig[];
  settings: {
    allowGuestActions: boolean;
    simulationNotice: boolean;
    currency: string;
    timezone: string;
    locale: string;
  };
  createdAt: string;
  updatedAt: string;
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  platformRole: 'user' | 'admin';
  createdAt: string;
}
