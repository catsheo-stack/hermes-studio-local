import React, { useState } from 'react';
import { Outlet, Link, useLocation } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import {
  LayoutDashboard, Inbox, FileCheck, Calendar, Users, Building2,
  Columns3, Settings, LogOut, Menu, X, ChevronRight, Brain, BookOpen
} from 'lucide-react';
import { Button } from '@/components/ui/button';

const NAV_ITEMS = [
  { path: '/', label: 'Dashboard', icon: LayoutDashboard },
  { path: '/inbox', label: 'AI Inbox', icon: Inbox },
  { path: '/analysis', label: 'Email Analysis', icon: Brain },
  { path: '/knowledge', label: 'Knowledge Lab', icon: BookOpen },
  { path: '/drafts', label: 'Draft Approvals', icon: FileCheck },
  { path: '/calendar', label: 'Calendar', icon: Calendar },
  { path: '/contacts', label: 'Contacts', icon: Users },
  { path: '/properties', label: 'Properties', icon: Building2 },
  { path: '/workflows', label: 'Workflows', icon: Columns3 },
  { path: '/settings', label: 'Settings', icon: Settings },
];

export default function AppLayout() {
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = () => {
    base44.auth.logout('/login');
  };

  return (
    <div className="min-h-screen flex bg-background">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 bg-black/30 z-40 lg:hidden" onClick={() => setSidebarOpen(false)} onTouchStart={() => setSidebarOpen(false)} style={{ pointerEvents: 'auto' }} />
      )}

      {/* Sidebar */}
      <aside className={`fixed lg:sticky top-0 left-0 z-50 h-screen w-64 bg-sidebar border-r border-sidebar-border flex flex-col transition-transform duration-300 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}>
        {/* Logo */}
        <div className="px-6 py-6 border-b border-sidebar-border">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="font-heading text-xl font-semibold tracking-tight text-sidebar-primary">
                Hermes Studio
              </h1>
              <p className="text-[11px] text-muted-foreground mt-0.5 tracking-wider uppercase">
                Real Estate Operations
              </p>
            </div>
            <button
              className="lg:hidden flex items-center justify-center w-14 h-14 text-muted-foreground hover:bg-sidebar-accent active:bg-sidebar-accent transition-colors pointer-events-auto"
              onClick={() => setSidebarOpen(false)}
              onTouchStart={(e) => { e.preventDefault(); setSidebarOpen(false); }}
              aria-label="Close menu"
              style={{ touchAction: 'manipulation' }}
            >
              <X className="w-6 h-6" />
            </button>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto">
          {NAV_ITEMS.map(item => {
            const isActive = location.pathname === item.path || 
              (item.path !== '/' && location.pathname.startsWith(item.path));
            return (
              <Link
                key={item.path}
                to={item.path}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200
                  ${isActive
                    ? 'bg-sidebar-accent text-sidebar-primary shadow-sm'
                    : 'text-muted-foreground hover:text-sidebar-foreground hover:bg-sidebar-accent/50'
                  }`}
              >
                <item.icon className={`w-[18px] h-[18px] ${isActive ? 'text-sidebar-primary' : ''}`} />
                {item.label}
                {isActive && <ChevronRight className="w-3.5 h-3.5 ml-auto opacity-40" />}
              </Link>
            );
          })}
        </nav>

        {/* Footer */}
        <div className="px-3 py-4 border-t border-sidebar-border">
          <button
            onClick={handleLogout}
            className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-muted-foreground hover:text-destructive hover:bg-destructive/5 transition-colors w-full"
          >
            <LogOut className="w-[18px] h-[18px]" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 min-w-0">
        {/* Mobile header */}
        <div className="lg:hidden sticky top-0 z-30 bg-background/80 backdrop-blur-md border-b border-border flex items-center">
          <button
            onClick={() => setSidebarOpen(true)}
            onTouchStart={(e) => { e.preventDefault(); setSidebarOpen(true); }}
            aria-label="Open menu"
            className="flex items-center justify-center w-14 h-14 flex-shrink-0 text-foreground hover:bg-accent active:bg-accent transition-colors pointer-events-auto"
            style={{ touchAction: 'manipulation' }}
          >
            <Menu className="w-6 h-6" />
          </button>
          <h1 className="font-heading text-lg font-semibold flex-1 min-w-0 truncate pr-4">Hermes Studio</h1>
        </div>

        <div className="p-4 md:p-6 lg:p-8 max-w-[1400px]">
          <Outlet />
        </div>
      </main>
    </div>
  );
}