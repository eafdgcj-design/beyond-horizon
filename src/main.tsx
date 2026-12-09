import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);

import { input as debugInput } from "./systems/input";
(window as unknown as Record<string, unknown>).__bhInput = debugInput;
