import React, { useState } from 'react';
import SidebarLayout from './components/Layout/SidebarLayout';
import FeedbackForm from './components/FeedbackForm/FeedbackForm';
import FeedbackTable from './components/FeedbackTable/FeedbackTable';
import './App.css';

export default function App() {
  const [view, setView] = useState('submit');

  return (
    <SidebarLayout active={view} onNavigate={setView}>
      {view === 'submit' ? <FeedbackForm /> : <FeedbackTable />}
    </SidebarLayout>
  );
}