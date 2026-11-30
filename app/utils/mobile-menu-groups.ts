import type { PortalRole } from './portal-task-navigation';

export interface MobileMenuLink { label: string; icon: string; to: string; active: boolean }
export interface MobileMenuGroup { label: string; items: MobileMenuLink[] }

// Consume the actual role-specific sidebar menu; never build links from server data.
export function mobileMenuGroups(role: PortalRole, navigation: unknown, path: string): MobileMenuGroup[] {
  const groups: MobileMenuGroup[] = [];
  const seen = new Set<string>();
  const prefix = `/${role}/`;
  const current = path.replace(/\/$/, '');
  function add(group: MobileMenuGroup, raw: unknown) {
    if (!raw || typeof raw !== 'object') return;
    const item = raw as Record<string, unknown>;
    if (typeof item.to !== 'string' || !item.to.startsWith(prefix) || /[\\?#]/.test(item.to) || item.to.includes('..') || seen.has(item.to) || typeof item.label !== 'string') return;
    seen.add(item.to);
    group.items.push({ label: item.label, icon: typeof item.icon === 'string' ? item.icon : 'i-lucide-arrow-right', to: item.to, active: false });
  }
  function collect(raw: unknown, group: MobileMenuGroup) {
    if (!raw || typeof raw !== 'object') return;
    const item = raw as Record<string, unknown>;
    if (item.type === 'label' && typeof item.label === 'string') { group.label = item.label; return; }
    if (Array.isArray(item.children) && item.children.length) {
      const childGroup: MobileMenuGroup = { label: typeof item.label === 'string' ? item.label : 'More', items: [] };
      for (const child of item.children) add(childGroup, child);
      if (childGroup.items.length) groups.push(childGroup);
    } else add(group, item);
  }
  if (!Array.isArray(navigation)) return groups;
  // Staff grouped arrays and librarian nested sections both originate in the layout.
  for (const raw of navigation) {
    const group: MobileMenuGroup = { label: 'Overview', items: [] };
    if (Array.isArray(raw)) { for (const entry of raw) collect(entry, group); }
    else collect(raw, group);
    if (group.items.length) groups.push(group);
  }
  // This existing admin route is deliberately nested under Maintenance rather than in the sidebar.
  if (role === 'admin' && seen.has('/admin/system-health')) {
    const group = groups.find(g => g.items.some(item => item.to === '/admin/system-health'));
    if (group) add(group, { label: 'Record checks', icon: 'i-lucide-shield-check', to: '/admin/data-integrity' });
  }
  const best = groups.flatMap(g => g.items).filter(item => current === item.to || current.startsWith(`${item.to}/`)).sort((a,b) => b.to.length - a.to.length)[0];
  if (best) best.active = true;
  return groups;
}
