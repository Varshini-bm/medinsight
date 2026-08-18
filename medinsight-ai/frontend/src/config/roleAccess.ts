import { UserRole } from '../types/clinical';

export interface NavItemConfig {
  key: string;
  label: string;
  path: string;
  iconName: string;
  badge?: string;
}

export interface NavSectionConfig {
  title: string;
  items: NavItemConfig[];
}

export interface RoleConfig {
  label: string;
  department: string;
  defaultPath: string;
  navPaths: string[];
  allowedRoutes: (string | RegExp)[];
}

export const ALL_NAV_SECTIONS: NavSectionConfig[] = [
  {
    title: 'CLINICAL',
    items: [
      {
        key: 'overview',
        label: 'Overview',
        path: '/',
        iconName: 'Activity'
      },
      {
        key: 'patients',
        label: 'Patient Census',
        path: '/patients',
        iconName: 'Users'
      },
      {
        key: 'admissions',
        label: 'Admissions',
        path: '/patients/new',
        iconName: 'UserPlus'
      }
    ]
  },
  {
    title: 'CARE MANAGEMENT',
    items: [
      {
        key: 'high-risk',
        label: 'Care Coordination',
        path: '/high-risk',
        iconName: 'ShieldAlert',
        badge: 'Priority'
      },
      {
        key: 'risk',
        label: 'Readmission Risk',
        path: '/risk',
        iconName: 'BrainCircuit'
      },
      {
        key: 'post-discharge',
        label: 'Post-Discharge Care',
        path: '/post-discharge',
        iconName: 'HeartPulse'
      },
      {
        key: 'discharge-planning',
        label: 'Discharge Planning',
        path: '/reports',
        iconName: 'FileText'
      },
      {
        key: 'risk-reports',
        label: 'Risk Reports',
        path: '/risk-reports',
        iconName: 'BarChart3',
        badge: 'Rollup'
      }
    ]
  },
  {
    title: 'OPERATIONS',
    items: [
      {
        key: 'analytics',
        label: 'Analytics',
        path: '/analytics',
        iconName: 'TrendingUp'
      },
      {
        key: 'integrations',
        label: 'Integrations',
        path: '/integrations',
        iconName: 'Share2'
      }
    ]
  },
  {
    title: 'SYSTEM',
    items: [
      {
        key: 'system-health',
        label: 'Administration',
        path: '/system-health',
        iconName: 'Server'
      }
    ]
  }
];

export const roleAccess: Record<UserRole, RoleConfig> = {
  physician: {
    label: 'Physician',
    department: 'Internal Medicine',
    defaultPath: '/',
    navPaths: [
      '/',
      '/patients',
      '/patients/new',
      '/risk',
      '/post-discharge',
      '/reports',
      '/risk-reports'
    ],
    allowedRoutes: [
      '/',
      '/patients',
      '/patients/new',
      '/add-patient',
      '/risk',
      '/post-discharge',
      '/reports',
      '/risk-reports',
      '/chat',
      /^\/patients\/[^\/]+$/,
      /^\/ehr\/[^\/]+$/,
      /^\/patients\/[^\/]+\/encounters\/[^\/]+\/risk$/
    ]
  },
  nurse: {
    label: 'Inpatient Nurse',
    department: 'Inpatient Medical Ward 5B',
    defaultPath: '/patients',
    navPaths: [
      '/',
      '/patients',
      '/risk',
      '/post-discharge'
    ],
    allowedRoutes: [
      '/',
      '/patients',
      '/risk',
      '/post-discharge',
      '/chat',
      /^\/patients\/[^\/]+$/,
      /^\/ehr\/[^\/]+$/,
      /^\/patients\/[^\/]+\/encounters\/[^\/]+\/risk$/
    ]
  },
  care_coordinator: {
    label: 'Care Coordinator',
    department: 'Transitional Care & Discharge Planning',
    defaultPath: '/high-risk',
    navPaths: [
      '/patients',
      '/high-risk',
      '/risk',
      '/post-discharge',
      '/reports',
      '/risk-reports'
    ],
    allowedRoutes: [
      '/patients',
      '/high-risk',
      '/risk',
      '/post-discharge',
      '/reports',
      '/risk-reports',
      '/chat',
      /^\/patients\/[^\/]+$/,
      /^\/ehr\/[^\/]+$/,
      /^\/patients\/[^\/]+\/encounters\/[^\/]+\/risk$/
    ]
  },
  dietician: {
    label: 'Dietician / Nutritionist',
    department: 'Clinical Nutrition & Diabetes Education',
    defaultPath: '/post-discharge',
    navPaths: [
      '/patients',
      '/post-discharge'
    ],
    allowedRoutes: [
      '/patients',
      '/post-discharge',
      '/chat',
      /^\/patients\/[^\/]+$/,
      /^\/ehr\/[^\/]+$/
    ]
  },
  rehab_specialist: {
    label: 'Rehab Specialist / PT',
    department: 'Physical Rehabilitation & Mobility',
    defaultPath: '/post-discharge',
    navPaths: [
      '/patients',
      '/high-risk',
      '/post-discharge'
    ],
    allowedRoutes: [
      '/patients',
      '/high-risk',
      '/post-discharge',
      '/chat',
      /^\/patients\/[^\/]+$/,
      /^\/ehr\/[^\/]+$/
    ]
  },
  administrator: {
    label: 'System Administrator',
    department: 'Hospital IT & Clinical Informatics',
    defaultPath: '/system-health',
    navPaths: [
      '/',
      '/patients',
      '/patients/new',
      '/high-risk',
      '/risk',
      '/post-discharge',
      '/reports',
      '/risk-reports',
      '/analytics',
      '/integrations',
      '/system-health'
    ],
    allowedRoutes: [
      '/',
      '/patients',
      '/patients/new',
      '/add-patient',
      '/high-risk',
      '/risk',
      '/post-discharge',
      '/reports',
      '/risk-reports',
      '/analytics',
      '/integrations',
      '/system-health',
      '/chat',
      /^\/patients\/[^\/]+$/,
      /^\/ehr\/[^\/]+$/,
      /^\/patients\/[^\/]+\/encounters\/[^\/]+\/risk$/
    ]
  }
};

export const getDefaultRouteForRole = (role?: string | null): string => {
  if (!role) return '/login';
  const config = roleAccess[role as UserRole];
  return config ? config.defaultPath : '/login';
};

export const isRouteAllowedForRole = (pathname: string, role?: string | null): boolean => {
  if (!role) return false;
  if (role === 'administrator') return true;

  const config = roleAccess[role as UserRole];
  if (!config) return false;

  return config.allowedRoutes.some((routePattern) => {
    if (typeof routePattern === 'string') {
      return routePattern === pathname;
    }
    return routePattern.test(pathname);
  });
};

export const getVisibleNavSections = (role?: string | null): NavSectionConfig[] => {
  if (!role) return [];
  const config = roleAccess[role as UserRole];
  if (!config) return [];

  return ALL_NAV_SECTIONS.map((section) => {
    const visibleItems = section.items.filter((item) => config.navPaths.includes(item.path));
    return {
      title: section.title,
      items: visibleItems
    };
  }).filter((section) => section.items.length > 0);
};
