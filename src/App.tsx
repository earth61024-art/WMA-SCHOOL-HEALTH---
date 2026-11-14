/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { UserProfile } from './types';
import { dataService } from './services/dataService';
import { Topbar } from './components/layout/Topbar';
import { Sidebar } from './components/layout/Sidebar';
import { DashboardView } from './components/dashboard/DashboardView';
import { NurseVisitForm } from './components/nurse-visit/NurseVisitForm';
import { VisitHistoryView } from './components/history/VisitHistoryView';
import { StudentDatabaseView } from './components/students/StudentDatabaseView';
import { AnalyticsView } from './components/analytics/AnalyticsView';
import { ReportsView } from './components/reports/ReportsView';
import { UserManagementView } from './components/users/UserManagementView';
import { SettingsView } from './components/settings/SettingsView';
import { GoogleWorkspaceProvider } from './contexts/GoogleWorkspaceContext';

export default function App() {
  const [currentUser, setCurrentUser] = useState<UserProfile>(() => dataService.getCurrentUser());
  const [currentView, setCurrentView] = useState<string>('dashboard');
  const [selectedStudentHistoryId, setSelectedStudentHistoryId] = useState<string | null>(null);
  const [settingsActiveTab, setSettingsActiveTab] = useState<string>('school');

  const handleUserChange = (newUser: UserProfile) => {
    dataService.setCurrentUser(newUser);
    setCurrentUser(newUser);

    // If teacher tries to view admin-only views, redirect to dashboard
    if (newUser.role === 'teacher' && ['nurse-visit', 'users', 'settings'].includes(currentView)) {
      setCurrentView('dashboard');
    }
  };

  const handleNavigate = (view: string) => {
    setCurrentView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleViewStudentHistory = (studentId: string) => {
    setSelectedStudentHistoryId(studentId);
    setCurrentView('history');
  };

  const handleOpenSettingsTab = (tab: string) => {
    setSettingsActiveTab(tab);
    setCurrentView('settings');
  };

  return (
    <GoogleWorkspaceProvider>
    <div className="min-h-screen bg-slate-50 flex flex-col text-slate-800 font-sans print-layout-reset">
      
      {/* Top Navigation Bar */}
      <Topbar
        currentUser={currentUser}
        onUserChange={handleUserChange}
        onOpenSettingsTab={handleOpenSettingsTab}
        onNavigate={handleNavigate}
      />

      {/* Main Layout Body */}
      <div className="flex-1 flex flex-col md:flex-row min-w-0 print-layout-reset">
        
        {/* Sidebar (Desktop) */}
        <div className="hidden md:block no-print">
          <Sidebar
            currentView={currentView}
            onNavigate={handleNavigate}
            currentUser={currentUser}
          />
        </div>

        {/* Mobile Navigation Header Tabs */}
        <div className="md:hidden bg-slate-900 text-slate-300 p-2 overflow-x-auto flex gap-1 border-b border-slate-800 no-print">
          {[
            { id: 'dashboard', label: 'Dashboard' },
            ...(currentUser.role !== 'teacher' ? [{ id: 'nurse-visit', label: '+ บันทึกตรวจ' }] : []),
            { id: 'history', label: 'ประวัติ' },
            { id: 'students', label: 'นักเรียน' },
            { id: 'analytics', label: 'สถิติ' },
            { id: 'reports', label: 'รายงาน' },
            ...(currentUser.role !== 'teacher' ? [{ id: 'users', label: 'ผู้ใช้/ประวัติ' }] : []),
            ...(currentUser.role !== 'teacher' ? [{ id: 'settings', label: 'ตั้งค่า' }] : []),
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => handleNavigate(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs whitespace-nowrap font-medium ${
                currentView === tab.id
                  ? 'bg-blue-600 text-white font-semibold'
                  : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Dynamic Content Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 min-w-0 overflow-y-auto print-layout-reset">
          {currentView === 'dashboard' && (
            <DashboardView
              currentUser={currentUser}
              onNavigate={handleNavigate}
              onSelectStudentHistory={handleViewStudentHistory}
            />
          )}

          {currentView === 'nurse-visit' && (
            <NurseVisitForm
              currentUser={currentUser}
              onSuccessNavigate={handleNavigate}
            />
          )}

          {currentView === 'history' && (
            <VisitHistoryView
              currentUser={currentUser}
              initialStudentId={selectedStudentHistoryId}
            />
          )}

          {currentView === 'students' && (
            <StudentDatabaseView
              currentUser={currentUser}
              onViewStudentHistory={handleViewStudentHistory}
            />
          )}

          {currentView === 'analytics' && (
            <AnalyticsView
              currentUser={currentUser}
              onViewStudentHistory={handleViewStudentHistory}
            />
          )}

          {currentView === 'reports' && (
            <ReportsView
              currentUser={currentUser}
            />
          )}

          {currentView === 'users' && currentUser.role !== 'teacher' && (
            <UserManagementView
              currentUser={currentUser}
            />
          )}

          {currentView === 'settings' && currentUser.role !== 'teacher' && (
            <SettingsView
              currentUser={currentUser}
              initialTab={settingsActiveTab}
            />
          )}
        </main>

      </div>

    </div>
    </GoogleWorkspaceProvider>
  );
}
