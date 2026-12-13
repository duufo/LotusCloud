import { Component, StrictMode, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';
import './v2.css';
import './deck.css';
import './mobile/phone.css';

import './stage.css';

if (!window.lotusNative) {
  document.documentElement.classList.add('desktop-ui');
  document.addEventListener('copy', event => {
    if (!(event.target instanceof Element && event.target.closest('input,textarea,[contenteditable=true]'))) event.preventDefault();
  });
}

declare global {
  interface Window { lotusError?: (error:unknown)=>void }
}
class ErrorBoundary extends Component<{children:ReactNode}> {
  state={failed:false};
  static getDerivedStateFromError(){return {failed:true}}
  componentDidCatch(error:Error){window.lotusError?.(error)}
  render(){return this.state.failed ? <p role="alert">Ошибка запуска Lotus</p> : this.props.children}
}
if(window.lotusError && (!window.api || !window.lotusNative))throw Error('Мобильный адаптер Lotus не загружен');
createRoot(document.getElementById('root')!).render(
  window.lotusNative ? <ErrorBoundary><App /></ErrorBoundary> : <StrictMode><App /></StrictMode>
);
