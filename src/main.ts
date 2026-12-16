import { createApp } from 'vue';
import { createPinia } from 'pinia';
import router from '@/router';
import App from '@/App.vue';
import '@/styles/main.css';
import '@/styles/wave22.css';
import '@/styles/readability-hotfix.css';
import '@/styles/global-clarity-hotfix.css';
import '@/styles/tag-micro-contrast-hotfix.css';
import '@/styles/v4-premium-ui.css';
import '@/styles/elevated-minimalism.css';

const app = createApp(App);

app.use(createPinia());
app.use(router);

app.mount('#app');

if (import.meta.env.PROD && typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {
      // Ignore SW registration errors in restricted contexts
    });
  });
}
