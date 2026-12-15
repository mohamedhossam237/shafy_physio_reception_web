import React, { useState } from 'react';
import Link from 'next/link';
import { ChevronDown } from 'lucide-react';

// Grouped sidebar navigation. Secondary groups stay folded until opened or active.
export default function SidebarNav({ groups, pathname, onNavigate }) {
  const [openGroups, setOpenGroups] = useState({});

  // Longest matching path wins, so /therapists/kpis does not also light up /therapists.
  const activePath = groups
    .flatMap((group) => group.items.map((item) => item.path))
    .filter((path) => (path === '/' ? pathname === '/' : pathname === path || pathname.startsWith(path + '/')))
    .sort((a, b) => b.length - a.length)[0];

  return (
    <nav className="side-nav" aria-label="القائمة الرئيسية">
      {groups.filter((group) => group.items.length > 0).map((group) => {
        const hasActive = group.items.some((item) => item.path === activePath);
        const open = !group.collapsible || (openGroups[group.title] ?? hasActive);
        return (
          <div key={group.title || 'main'} className="side-group">
            {group.collapsible ? (
              <button
                type="button"
                className="side-group-title"
                aria-expanded={open}
                onClick={() => setOpenGroups((current) => ({ ...current, [group.title]: !open }))}
              >
                <span>{group.title}</span>
                <ChevronDown size={14} />
              </button>
            ) : (
              group.title && <div className="side-group-title">{group.title}</div>
            )}
            {open && group.items.map((item) => {
              const Icon = item.icon;
              const active = item.path === activePath;
              return (
                <Link
                  key={item.path}
                  href={item.path}
                  onClick={onNavigate}
                  className={`side-item ${active ? 'active' : ''}`}
                  aria-current={active ? 'page' : undefined}
                >
                  <Icon size={18} />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        );
      })}
    </nav>
  );
}
