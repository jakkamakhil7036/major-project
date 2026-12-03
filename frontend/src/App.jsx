import { useEffect, useState } from 'react';
import WorkflowEditor from './components/editor/WorkflowEditor';
import HomeDashboard from './pages/HomeDashboard';
import { useSystemStore } from './store/useSystemStore';

export default function App() {
  const [activeView, setActiveView] = useState('editor');
  const { health, error, checkHealth } = useSystemStore();

  useEffect(() => {
    checkHealth();
  }, [checkHealth]);

  if (activeView === 'dashboard') {
    return <HomeDashboard onOpenEditor={() => setActiveView('editor')} />;
  }

  return (
    <WorkflowEditor
      activeView={activeView}
      onChangeView={setActiveView}
      backendHealth={health}
      backendError={error}
    />
  );
}
