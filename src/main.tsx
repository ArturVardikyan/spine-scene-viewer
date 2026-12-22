import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { AppStore } from './app/AppStore';
import { App } from './ui/App';
import './ui/styles.css';

const store = new AppStore();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App store={store} />
  </StrictMode>,
);
