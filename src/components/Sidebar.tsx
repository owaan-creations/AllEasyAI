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
  Sparkles,
  Lock,
  Compass
} from 'lucide-react';
import { AppStep } from '../types';
import MonetagInPagePush from './MonetagInPagePush';

interface SidebarProps {
  currentStep: AppStep;
  onStepChange: (step: AppStep) => void;
  maxWorkflowIndex: number;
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
}: SidebarProps) {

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
    { id: 'dashboard' as AppStep, label: 'Workspace', icon: LayoutDashboard, isWorkflow: false },
    { id: 'leads' as AppStep, label: 'Find Leads', icon: Search, isWorkflow: false },
    { id: 'settings' as AppStep, label: 'Settings', icon: Settings, isWorkflow: false },
  ];

  const workflowItems = [
    { id: 'pick' as AppStep, label: '1. Pick Lead', icon: MapPin, workflowIdx: 1 },
    { id: 'brief' as AppStep, label: '2. Create Brief', icon: FileText, workflowIdx: 2 },
    { id: 'build' as AppStep, label: '3. Build Site', icon: Code, workflowIdx: 3 },
    { id: 'host' as AppStep, label: '4. Go Live', icon: Globe, workflowIdx: 4 },
    { id: 'practice' as AppStep, label: '5. Pitch Arena', icon: Mic, workflowIdx: 5 },
    { id: 'edit' as AppStep, label: '6. Live Editor', icon: Compass, workflowIdx: 6 },
  ];

  const handleStepClick = (stepId: AppStep, isWorkflow: boolean, requiredIndex?: number) => {
    if (isWorkflow && requiredIndex !== undefined) {
      if (maxWorkflowIndex < requiredIndex) return;
    }
    onStepChange(stepId);
  };

  return (
    <div 
      className="h-screen bg-white border-r border-slate-200 flex flex-col shrink-0 transition-all duration-300 relative z-30 shadow-xs overflow-x-hidden"
      style={{ width: isCollapsed ? '60px' : '240px' }}
    >
      {/* Logo Container */}
      <div className={`h-14 flex items-center justify-center border-b border-slate-100 bg-slate-50/50 ${isCollapsed ? 'px-1' : 'px-4'}`}>
        {!isCollapsed ? (
          <div className="flex items-center justify-between w-full">
            <div className="flex items-center gap-2">
              <div className="h-8 w-8 rounded-lg bg-gradient-to-tr from-indigo-500 to-purple-600 flex items-center justify-center shrink-0">
                <Sparkles className="h-4 w-4 text-white" />
              </div>
              <span className="font-extrabold text-slate-900 tracking-tight text-sm uppercase">
                AllEasy<span className="text-indigo-600 font-medium lowercase">.ai</span>
              </span>
            </div>
            <button 
              onClick={() => setIsCollapsed(true)}
              className="p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-all"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-center w-full">
            <button 
              onClick={() => setIsCollapsed(false)}
              className="p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-all"
              title="Expand sidebar"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      {/* Scrollable content area */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden">
        {/* Global Navigation */}
        <div className={`${isCollapsed ? 'p-1.5 space-y-0.5' : 'p-3 space-y-1'}`}>
          {!isCollapsed && <p className="text-[10px] font-bold text-slate-400 px-3 uppercase tracking-wider mb-2">Workspace</p>}
          {menuItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentStep === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleStepClick(item.id, false)}
                className={`w-full flex items-center justify-center ${isCollapsed ? 'p-2' : 'gap-3 px-3 py-2.5'} rounded-lg text-sm font-medium transition-all ${
                  isActive 
                    ? 'bg-indigo-50 text-indigo-600' 
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
                title={isCollapsed ? item.label : undefined}
              >
                <Icon className={`h-4.5 w-4.5 shrink-0 ${isActive ? 'text-indigo-600' : 'text-slate-400'}`} />
                {!isCollapsed && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </div>

        {/* Workflow Menu */}
        <div className={`border-t border-slate-100 ${isCollapsed ? 'p-1.5 space-y-0.5' : 'p-3 space-y-1'}`}>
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
                className={`w-full flex items-center justify-center ${isCollapsed ? 'p-2' : 'gap-3 px-3 py-2.5'} rounded-lg text-sm font-medium transition-all ${
                  isLocked 
                    ? 'opacity-40 cursor-not-allowed text-slate-400' 
                    : isActive 
                      ? 'bg-indigo-50 text-indigo-600' 
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
                title={isCollapsed ? `${item.label}${isLocked ? ' (Locked)' : ''}` : undefined}
              >
                <Icon className={`h-4.5 w-4.5 shrink-0 ${isActive ? 'text-indigo-600' : isLocked ? 'text-slate-300' : 'text-slate-400'}`} />
                {!isCollapsed && <span className="truncate">{item.label}</span>}
                {!isCollapsed && isLocked && (
                  <Lock className="h-3 w-3 text-slate-300 shrink-0 ml-1" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Ad */}
      <MonetagInPagePush zoneKey="sidebar" className="px-2 py-1" />

      {/* User info */}
      <div className={`${isCollapsed ? 'p-2' : 'p-3'} border-t border-slate-100 bg-slate-50/30`}>
        <div className={`flex ${isCollapsed ? 'justify-center' : 'items-center gap-2.5 px-2 py-1.5'}`}>
          <div className="h-8 w-8 rounded-full bg-indigo-100 border border-indigo-200 flex items-center justify-center text-xs font-bold text-indigo-700 shrink-0">
            {userName ? userName.charAt(0).toUpperCase() : 'U'}
          </div>
        </div>
      </div>
    </div>
  );
}
