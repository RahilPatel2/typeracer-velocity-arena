import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import './index.css';

// Prevent accidental iOS/Android pinch-zoom while allowing normal single-finger scrolling
if (typeof window !== 'undefined') {
  const blockEvent = (e: Event) => {
    e.preventDefault();
  };
  document.addEventListener('gesturestart', blockEvent, { passive: false });
  document.addEventListener('gesturechange', blockEvent, { passive: false });
  document.addEventListener('gestureend', blockEvent, { passive: false });
  document.addEventListener(
    'touchmove',
    (e: TouchEvent) => {
      if (e.touches.length > 1) {
        e.preventDefault();
      }
    },
    { passive: false }
  );
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
