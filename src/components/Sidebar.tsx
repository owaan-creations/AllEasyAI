import React from 'react';
import { 
  LayoutDashboard, 
  Search, 
  Settings, 
  MapPin, 
  FileText, 
  Code, 
  Globe, 
  Mic, 
  ChevronLeft, 
  ChevronRight, 
  LogOut, 
  Sparkles,
  Lock,
  Compass
} from 'lucide-react';
import { AppStep } from '../types';
import MonetagInPagePush from './MonetagInPagePush';

interface SidebarProps {
  currentStep: AppStep;
  onStepChange: (step: AppStep) => void;
  maxWorkflowIndex: number; // 0 = Leads, 1 = Pick, 2 = Brief, 3 = Build, 4 = Host, 5 = Practice, 6 = Edit
  isCollapsed: boolean;
  setIsCollapsed: (collapsed: boolean) => void;
  userName: string;
  userEmail: string;
  onLogout: () => void;
}

export default function Sidebar({
  currentStep,
  onStepChange,
  maxWorkflowIndex,
  isCollapsed,
  setIsCollapsed,
  userName,
  userEmail,
  onLogout,
}: SidebarProps) {

  // Define step index for progressive workflow locks
  const stepWorkflowIndices: Record<AppStep, number> = {
    'dashboard': -1,
    'settings': -1,
    'leads': 0,
    'pick': 1,
    'brief': 2,
    'build': 3,
    'host': 4,
    'practice': 5,
    'edit': 6,
  };

  const menuItems = [
    {
      id: 'dashboard' as AppStep,
      label: 'Workspace',
      icon: LayoutDashboard,
      isWorkflow: false,
    },
    {
      id: 'leads' as AppStep,
      label: 'Find Leads',
      icon: Search,
      isWorkflow: false,
    },
    {
      id: 'settings' as AppStep,
      label: 'System Settings',
      icon: Settings,
      isWorkflow: false,
    },
  ];

  const workflowItems = [
    {
      id: 'pick' as AppStep,
      label: '1. Pick Lead',
      icon: MapPin,
      workflowIdx: 1,
    },
    {
      id: 'brief' as AppStep,
      label: '2. Create Brief',
      icon: FileText,
      workflowIdx: 2,
    },
    {
      id: 'build' as AppStep,
      label: '3. Build Site',
      icon: Code,
      workflowIdx: 3,
    },
    {
      id: 'host' as AppStep,
      label: '4. Go Live (Host)',
      icon: Globe,
      workflowIdx: 4,
    },
    {
      id: 'practice' as AppStep,
      label: '5. Pitch Arena',
      icon: Mic,
      workflowIdx: 5,
    },
    {
      id: 'edit' as AppStep,
      label: '6. Live Editor',
      icon: Compass,
      workflowIdx: 6,
    }
  ];

  const handleStepClick = (stepId: AppStep, isWorkflow: boolean, requiredIndex?: number) => {
    if (isWorkflow && requiredIndex !== undefined) {
      if (maxWorkflowIndex < requiredIndex) return; // Locked!
    }
    onStepChange(stepId);
  };

  return (
    <div 
      className="h-screen bg-white border-r border-slate-200 flex flex-col justify-between shrink-0 transition-all duration-300 relative z-30 shadow-xs"
      style={{ width: isCollapsed ? '64px' : '240px' }}
    >
      <div>
        {/* Logo Container */}
        <div className="h-16 flex items-center justify-between px-4 border-b border-slate-100 bg-slate-50/50">
          <div className="flex items-center gap-2 overflow-hidden">
            <div className="h-8 w-8 rounded-lg bg-gradient-to-tr from-indigo-500 to-purple-600 flex items-center justify-center shrink-0">
              <Sparkles className="h-4.5 w-4.5 text-white" />
            </div>
            {!isCollapsed && (
              <span className="font-extrabold text-slate-900 tracking-tight text-sm uppercase">
                AllEasy<span className="text-indigo-600 font-medium lowercase">.ai</span>
              </span>
            )}
          </div>
          {!isCollapsed && (
            <button 
              onClick={() => setIsCollapsed(true)}
              className="p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-all"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          )}
          {isCollapsed && (
            <button 
              onClick={() => setIsCollapsed(false)}
              className="p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-all mx-auto"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Global Navigation */}
        <div className="p-3 space-y-1">
          {!isCollapsed && <p className="text-[10px] font-bold text-slate-400 px-3 uppercase tracking-wider mb-2">Workspace</p>}
          {menuItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentStep === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleStepClick(item.id, false)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all text-left ${
                  isActive 
                    ? 'bg-indigo-50 text-indigo-600' 
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
                title={isCollapsed ? item.label : undefined}
              >
                <Icon className={`h-4.5 w-4.5 shrink-0 ${isActive ? 'text-indigo-600' : 'text-slate-400'}`} />
                {!isCollapsed && <span>{item.label}</span>}
              </button>
            );
          })}
        </div>

        {/* Linear Workflow Menu */}
        <div className="p-3 border-t border-slate-100 space-y-1">
          {!isCollapsed && <p className="text-[10px] font-bold text-slate-400 px-3 uppercase tracking-wider mb-2">Active Campaign</p>}
          {workflowItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentStep === item.id;
            const isLocked = maxWorkflowIndex < item.workflowIdx;
            
            return (
              <button
                key={item.id}
                disabled={isLocked}
                onClick={() => handleStepClick(item.id, true, item.workflowIdx)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-all text-left ${
                  isLocked 
                    ? 'opacity-40 cursor-not-allowed text-slate-400' 
                    : isActive 
                      ? 'bg-indigo-50 text-indigo-600' 
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
                title={isCollapsed ? `${item.label}${isLocked ? ' (Locked)' : ''}` : undefined}
              >
                <div className="flex items-center gap-3 overflow-hidden">
                  <Icon className={`h-4.5 w-4.5 shrink-0 ${isActive ? 'text-indigo-600' : isLocked ? 'text-slate-300' : 'text-slate-400'}`} />
                  {!isCollapsed && <span className="truncate">{item.label}</span>}
                </div>
                {!isCollapsed && isLocked && (
                  <Lock className="h-3 w-3 text-slate-300 shrink-0 ml-1" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* ── MONETAG: In-Page Push (sidebar) ── */}
      <MonetagInPagePush zoneKey="sidebar" className="px-2 py-1" />

      {/* Sidebar Footer User Info & Exit */}
      <div className="p-3 border-t border-slate-100 bg-slate-50/30 space-y-2">
        {/* Small profile indicator */}
        {!isCollapsed ? (
          <div className="flex items-center gap-2.5 px-2 py-1.5 overflow-hidden">
            <div className="h-8 w-8 rounded-full bg-indigo-100 border border-indigo-200 flex items-center justify-center text-xs font-bold text-indigo-700 shrink-0">
              {userName ? userName.charAt(0).toUpperCase() : 'U'}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-slate-900 truncate leading-none mb-1">{userName || 'Active User'}</p>
              <p className="text-[10px] text-slate-400 truncate leading-none">{userEmail || 'free-tier'}</p>
            </div>
          </div>
        ) : (
          <div className="h-8 w-8 rounded-full bg-indigo-100 border border-indigo-200 flex items-center justify-center text-xs font-bold text-indigo-700 mx-auto" title={userName}>
            {userName ? userName.charAt(0).toUpperCase() : 'U'}
          </div>
        )}

        <button
          onClick={onLogout}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-all text-left"
          title={isCollapsed ? "Logout" : undefined}
        >
          <LogOut className="h-4 w-4 text-slate-400 shrink-0 group-hover:text-rose-500" />
          {!isCollapsed && <span>Logout Account</span>}
        </button>
      </div>
    </div>
  );
}
