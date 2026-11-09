/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AdminDashboardPage } from './components/AdminDashboardPage.tsx';
import { SetupGuidePage } from './components/SetupGuidePage.tsx';
import { WeddingInvitationPage } from './components/WeddingInvitationPage.tsx';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<WeddingInvitationPage />} />
        <Route path="/invitation/:slug" element={<WeddingInvitationPage />} />
        <Route path="/admin" element={<AdminDashboardPage />} />
        <Route path="/setup" element={<SetupGuidePage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
