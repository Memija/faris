import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { gameStore } from './engine/store';
import './ui/styles/theme.css';

// Dev-only debugging handle (inspect the running game from the console).
if (import.meta.env.DEV) Object.assign(window, { __game: gameStore });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
