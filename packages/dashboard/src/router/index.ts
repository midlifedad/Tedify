import { createRouter, createWebHashHistory } from 'vue-router';

const routes = [
  {
    path: '/',
    name: 'dashboard',
    component: () => import('../views/DashboardView.vue'),
  },
  {
    path: '/presentation/:id',
    name: 'presentation',
    component: () => import('../views/PresentationView.vue'),
  },
  {
    path: '/browse',
    name: 'browse',
    component: () => import('../views/BrowserView.vue'),
  },
];

export const router = createRouter({
  history: createWebHashHistory(),
  routes,
});
