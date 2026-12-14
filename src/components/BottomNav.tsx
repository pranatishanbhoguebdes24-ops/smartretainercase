import React from 'react';
import { MainTab } from '../types/kindcase';

interface BottomNavProps {
  activeTab: MainTab;
  onSelectTab: (tab: MainTab) => void;
}

const TABS: { id: MainTab; label: string; icon: string }[] = [
  { id: 'home', label: 'Home', icon: 'home' },
  { id: 'find', label: 'Find & Care', icon: 'explore' },
  { id: 'progress', label: 'Progress', icon: 'bar_chart' },
  { id: 'settings', label: 'Settings', icon: 'settings' },
];

export const BottomNav: React.FC<BottomNavProps> = ({ activeTab, onSelectTab }) => {
  return (
    <nav
      aria-label="Primary navigation"
      className="sticky bottom-0 left-0 right-0 z-20 bg-surface-card/95 backdrop-blur-md border-t border-outline-subtle px-gutter-sm py-gutter-sm shadow-[0_-4px_20px_-2px_rgba(18,24,38,0.04)] shrink-0"
    >
      <div role="tablist" aria-label="Main tabs" className="grid grid-cols-4">
        {TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              tabIndex={isActive ? 0 : -1}
              onClick={() => onSelectTab(tab.id)}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-gutter-xs py-gutter-xs font-label text-label-xs transition-all duration-150 ease-out whitespace-nowrap shrink-0 active:scale-95 ${
                isActive ? 'text-primary' : 'text-on-surface-muted hover:text-on-surface'
              }`}
            >
              <span
                className={`material-symbols-outlined text-headline-md ${
                  isActive ? 'material-symbols-filled' : ''
                }`}
                aria-hidden="true"
              >
                {tab.icon}
              </span>
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
