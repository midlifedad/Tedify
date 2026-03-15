/**
 * Curated component seed data for Tedify.
 *
 * 25 starter components across 6 categories:
 * - backgrounds (5): Visual background effects
 * - text-animations (5): Animated text components
 * - 3d (3): Three.js and CSS 3D components
 * - data-viz (5): Charts and data visualization
 * - interactive (4): User interaction components
 * - layout (3): Structural layout frames
 *
 * Each component has complete exampleUsage that agents can copy-paste
 * into create_slide for immediate use.
 */

import type { CreateComponentInput } from '../types';
import type { Database } from '../db/connection';
import { registerComponent, listComponents } from '../operations/components';

// ─── Backgrounds (5) ──────────────────────────────────────────────────────

const backgrounds: CreateComponentInput[] = [
  {
    name: 'Aurora Background',
    slug: 'aurora-background',
    category: 'backgrounds',
    vueComponent: '<AuroraBackground />',
    description: 'Shimmering aurora borealis effect with animated gradient waves',
    exampleUsage: `---
layout: default
---

<AuroraBackground :colors="['#7c3aed', '#2563eb', '#06b6d4']" :speed="0.5" />

<div class="absolute inset-0 flex items-center justify-center">
  <h1 class="text-6xl font-bold text-white">Welcome</h1>
</div>`,
  },
  {
    name: 'Particle Background',
    slug: 'particle-background',
    category: 'backgrounds',
    vueComponent: '<ParticleBackground />',
    description: 'Floating particles with connecting lines on canvas',
    exampleUsage: `---
layout: default
---

<ParticleBackground :count="80" color="#6366f1" :connect="true" />

<div class="absolute inset-0 flex items-center justify-center">
  <h1 class="text-5xl font-bold text-white">Innovation</h1>
</div>`,
  },
  {
    name: 'Gradient Mesh',
    slug: 'gradient-mesh',
    category: 'backgrounds',
    vueComponent: '<GradientMesh />',
    description: 'Smooth animated mesh gradient background with multiple color stops',
    exampleUsage: `---
layout: default
---

<GradientMesh :colors="['#f43f5e', '#8b5cf6', '#06b6d4', '#10b981']" />

<div class="absolute inset-0 flex items-center justify-center">
  <h2 class="text-4xl font-semibold text-white">Design Thinking</h2>
</div>`,
  },
  {
    name: 'Flickering Grid',
    slug: 'flickering-grid',
    category: 'backgrounds',
    vueComponent: '<FlickeringGrid />',
    description: 'Grid of cells that flicker with randomized opacity transitions',
    exampleUsage: `---
layout: default
---

<FlickeringGrid :rows="20" :cols="30" color="#3b82f6" :maxOpacity="0.3" />

<div class="absolute inset-0 flex items-center justify-center">
  <h1 class="text-5xl font-bold text-white">Data Matrix</h1>
</div>`,
  },
  {
    name: 'Starfield',
    slug: 'starfield',
    category: 'backgrounds',
    vueComponent: '<Starfield />',
    description: 'Animated starfield flying through space on canvas',
    exampleUsage: `---
layout: default
---

<Starfield :starCount="200" :speed="2" />

<div class="absolute inset-0 flex items-center justify-center">
  <h1 class="text-6xl font-bold text-white">To Infinity</h1>
</div>`,
  },
];

// ─── Text Animations (5) ──────────────────────────────────────────────────

const textAnimations: CreateComponentInput[] = [
  {
    name: 'Text Reveal',
    slug: 'text-reveal',
    category: 'text-animations',
    vueComponent: '<TextReveal />',
    description: 'Text that reveals character by character with a fade-in animation',
    dependencies: ['motion-v'],
    exampleUsage: `---
layout: center
---

<TextReveal text="The future of presentations" :delay="0.05" class="text-5xl font-bold" />`,
  },
  {
    name: 'Typewriter Effect',
    slug: 'typewriter-effect',
    category: 'text-animations',
    vueComponent: '<TypewriterEffect />',
    description: 'Classic typewriter animation with blinking cursor',
    exampleUsage: `---
layout: center
---

<TypewriterEffect :words="['Build.', 'Ship.', 'Scale.']" :typeSpeed="80" :deleteSpeed="50" :pauseTime="1500" class="text-5xl font-mono" />`,
  },
  {
    name: 'Blur Reveal Text',
    slug: 'blur-reveal-text',
    category: 'text-animations',
    vueComponent: '<BlurRevealText />',
    description: 'Text that transitions from blurred to sharp focus with stagger',
    dependencies: ['motion-v'],
    exampleUsage: `---
layout: center
---

<BlurRevealText text="Clarity emerges from complexity" :duration="0.8" :stagger="0.1" class="text-4xl font-serif" />`,
  },
  {
    name: 'Number Ticker',
    slug: 'number-ticker',
    category: 'text-animations',
    vueComponent: '<NumberTicker />',
    description: 'Animated number counter that ticks up to the target value',
    dependencies: ['motion-v'],
    exampleUsage: `---
layout: center
---

<div class="flex gap-16 items-end">
  <div class="text-center">
    <NumberTicker :value="2500" :duration="2" class="text-6xl font-bold text-blue-500" />
    <p class="mt-2 text-lg text-gray-500">Users</p>
  </div>
  <div class="text-center">
    <NumberTicker :value="99.9" :decimals="1" suffix="%" :duration="1.5" class="text-6xl font-bold text-green-500" />
    <p class="mt-2 text-lg text-gray-500">Uptime</p>
  </div>
</div>`,
  },
  {
    name: 'Colorful Text',
    slug: 'colorful-text',
    category: 'text-animations',
    vueComponent: '<ColorfulText />',
    description: 'Text with animated gradient color cycling through characters',
    exampleUsage: `---
layout: center
---

<ColorfulText text="Creative Design System" :colors="['#f43f5e', '#8b5cf6', '#06b6d4', '#10b981']" :speed="3" class="text-6xl font-bold" />`,
  },
];

// ─── 3D (3) ───────────────────────────────────────────────────────────────

const threeD: CreateComponentInput[] = [
  {
    name: 'Globe 3D',
    slug: 'globe-3d',
    category: '3d',
    vueComponent: '<Globe3D />',
    description: 'Interactive 3D globe with location markers using Three.js',
    dependencies: ['three', '@vueuse/core'],
    exampleUsage: `---
layout: default
---

<Globe3D :markers="[{ lat: 40.7, lng: -74, label: 'NYC' }, { lat: 51.5, lng: -0.1, label: 'London' }, { lat: 35.7, lng: 139.7, label: 'Tokyo' }]" :autoRotate="true" />

<div class="absolute bottom-10 left-10">
  <h2 class="text-3xl font-bold text-white">Global Reach</h2>
  <p class="text-gray-300">Serving users across 3 continents</p>
</div>`,
  },
  {
    name: '3D Card Effect',
    slug: 'card-3d-effect',
    category: '3d',
    vueComponent: '<Card3DEffect />',
    description: 'Card with perspective tilt that follows mouse movement',
    exampleUsage: `---
layout: center
---

<Card3DEffect :maxTilt="15" :glare="true" class="w-80 p-8 bg-white rounded-2xl shadow-xl">
  <h3 class="text-2xl font-bold mb-4">Premium Plan</h3>
  <p class="text-4xl font-bold text-blue-600 mb-4">$49/mo</p>
  <ul class="space-y-2 text-gray-600">
    <li>Unlimited projects</li>
    <li>Priority support</li>
    <li>Advanced analytics</li>
  </ul>
</Card3DEffect>`,
  },
  {
    name: '3D Carousel',
    slug: 'carousel-3d',
    category: '3d',
    vueComponent: '<Carousel3D />',
    description: 'Rotating carousel with 3D perspective transform',
    exampleUsage: `---
layout: center
---

<Carousel3D :items="['Product', 'Design', 'Engineering', 'Marketing', 'Sales']" :radius="300" :autoRotate="true" :speed="0.5" class="text-2xl font-semibold" />`,
  },
];

// ─── Data Viz (5) ─────────────────────────────────────────────────────────

const dataViz: CreateComponentInput[] = [
  {
    name: 'Bar Chart',
    slug: 'bar-chart',
    category: 'data-viz',
    vueComponent: '<BarChart />',
    description: 'Animated bar chart with customizable colors and labels',
    dependencies: ['chart.js', 'vue-chartjs'],
    exampleUsage: `---
layout: default
---

<BarChart
  :data="{ labels: ['Q1', 'Q2', 'Q3', 'Q4'], datasets: [{ label: 'Revenue', data: [120, 190, 300, 250], backgroundColor: '#3b82f6' }] }"
  title="Quarterly Revenue"
  class="w-3/4 mx-auto"
/>`,
  },
  {
    name: 'Line Chart',
    slug: 'line-chart',
    category: 'data-viz',
    vueComponent: '<LineChart />',
    description: 'Smooth line chart with fill area and tooltip support',
    dependencies: ['chart.js', 'vue-chartjs'],
    exampleUsage: `---
layout: default
---

<LineChart
  :data="{ labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'], datasets: [{ label: 'Users', data: [100, 250, 400, 350, 600, 900], borderColor: '#8b5cf6', fill: true }] }"
  title="User Growth"
  class="w-3/4 mx-auto"
/>`,
  },
  {
    name: 'Pie Chart',
    slug: 'pie-chart',
    category: 'data-viz',
    vueComponent: '<PieChart />',
    description: 'Animated pie/doughnut chart with legend and percentages',
    dependencies: ['chart.js', 'vue-chartjs'],
    exampleUsage: `---
layout: default
---

<PieChart
  :data="{ labels: ['Desktop', 'Mobile', 'Tablet'], datasets: [{ data: [55, 35, 10], backgroundColor: ['#3b82f6', '#8b5cf6', '#06b6d4'] }] }"
  title="Traffic Sources"
  :doughnut="true"
  class="w-96 mx-auto"
/>`,
  },
  {
    name: 'Stat Counter',
    slug: 'stat-counter',
    category: 'data-viz',
    vueComponent: '<StatCounter />',
    description: 'Animated statistic counter with label and optional icon',
    dependencies: ['motion-v'],
    exampleUsage: `---
layout: center
---

<div class="grid grid-cols-3 gap-12">
  <StatCounter :value="10000" label="Downloads" prefix="" suffix="+" icon="download" />
  <StatCounter :value="4.9" :decimals="1" label="Rating" prefix="" suffix="/5" icon="star" />
  <StatCounter :value="50" label="Countries" prefix="" suffix="+" icon="globe" />
</div>`,
  },
  {
    name: 'Progress Ring',
    slug: 'progress-ring',
    category: 'data-viz',
    vueComponent: '<ProgressRing />',
    description: 'Circular progress indicator with animated fill and percentage',
    exampleUsage: `---
layout: center
---

<div class="flex gap-12 items-center">
  <ProgressRing :value="85" color="#10b981" :size="150" label="Complete" />
  <ProgressRing :value="62" color="#f59e0b" :size="150" label="In Progress" />
  <ProgressRing :value="23" color="#ef4444" :size="150" label="At Risk" />
</div>`,
  },
];

// ─── Interactive (4) ──────────────────────────────────────────────────────

const interactive: CreateComponentInput[] = [
  {
    name: 'Click Counter',
    slug: 'click-counter',
    category: 'interactive',
    vueComponent: '<ClickCounter />',
    description: 'Interactive button with animated click count for audience engagement',
    exampleUsage: `---
layout: center
---

<ClickCounter label="Agree?" color="#10b981" class="text-2xl" />`,
  },
  {
    name: 'Poll Vote',
    slug: 'poll-vote',
    category: 'interactive',
    vueComponent: '<PollVote />',
    description: 'Interactive poll with animated vote bars for live audience voting',
    exampleUsage: `---
layout: center
---

<PollVote
  question="What framework do you prefer?"
  :options="['React', 'Vue', 'Svelte', 'Angular']"
  :colors="['#3b82f6', '#10b981', '#f97316', '#ef4444']"
/>`,
  },
  {
    name: 'Tabs Panel',
    slug: 'tabs-panel',
    category: 'interactive',
    vueComponent: '<TabsPanel />',
    description: 'Tabbed content panel for organizing information in switchable views',
    exampleUsage: `---
layout: default
---

<TabsPanel :tabs="[
  { label: 'Overview', content: 'High-level product summary and key metrics.' },
  { label: 'Features', content: 'Core features: real-time sync, offline mode, team sharing.' },
  { label: 'Pricing', content: 'Free tier available. Pro plan at $19/mo.' }
]" />`,
  },
  {
    name: 'QR Code',
    slug: 'qr-code',
    category: 'interactive',
    vueComponent: '<QRCode />',
    description: 'Dynamic QR code generator for sharing links during presentations',
    dependencies: ['qrcode'],
    exampleUsage: `---
layout: center
---

<div class="text-center">
  <QRCode value="https://example.com/feedback" :size="200" class="mx-auto" />
  <p class="mt-4 text-xl text-gray-600">Scan to give feedback</p>
</div>`,
  },
];

// ─── Layout (3) ───────────────────────────────────────────────────────────

const layout: CreateComponentInput[] = [
  {
    name: 'Browser Frame',
    slug: 'browser-frame',
    category: 'layout',
    vueComponent: '<BrowserFrame />',
    description: 'Browser window chrome frame for showcasing web screenshots or demos',
    exampleUsage: `---
layout: center
---

<BrowserFrame url="https://myapp.com" class="w-4/5 mx-auto">
  <img src="/screenshots/dashboard.png" alt="Dashboard" class="w-full" />
</BrowserFrame>`,
  },
  {
    name: 'Phone Frame',
    slug: 'phone-frame',
    category: 'layout',
    vueComponent: '<PhoneFrame />',
    description: 'Mobile phone device frame for showcasing mobile app screens',
    exampleUsage: `---
layout: center
---

<PhoneFrame :notch="true" class="mx-auto">
  <img src="/screenshots/mobile-app.png" alt="Mobile App" class="w-full h-full object-cover" />
</PhoneFrame>`,
  },
  {
    name: 'Bento Grid',
    slug: 'bento-grid',
    category: 'layout',
    vueComponent: '<BentoGrid />',
    description: 'Responsive bento-style grid layout for showcasing multiple items',
    exampleUsage: `---
layout: default
---

<BentoGrid :items="[
  { title: 'Fast', description: 'Lightning quick builds', span: 2 },
  { title: 'Secure', description: 'Enterprise-grade security', span: 1 },
  { title: 'Scalable', description: 'Handles millions of users', span: 1 },
  { title: 'Beautiful', description: 'Pixel-perfect design', span: 2 }
]" :cols="3" />`,
  },
];

// ─── Exported catalog ─────────────────────────────────────────────────────

/**
 * All 25 curated starter components.
 *
 * Categories:
 * - backgrounds (5): aurora, particles, gradient-mesh, flickering-grid, starfield
 * - text-animations (5): text-reveal, typewriter, blur-reveal, number-ticker, colorful-text
 * - 3d (3): globe, card-3d, carousel
 * - data-viz (5): bar-chart, line-chart, pie-chart, stat-counter, progress-ring
 * - interactive (4): click-counter, poll-vote, tabs-panel, qr-code
 * - layout (3): browser-frame, phone-frame, bento-grid
 */
export const CURATED_COMPONENTS: CreateComponentInput[] = [
  ...backgrounds,
  ...textAnimations,
  ...threeD,
  ...dataViz,
  ...interactive,
  ...layout,
];

/**
 * Seed the component registry with all curated components.
 *
 * Idempotent: checks if components already exist before inserting.
 * Returns the inserted components (empty array if already seeded).
 */
export async function seedComponents(db: Database): Promise<ReturnType<typeof registerComponent> extends Promise<infer T> ? T[] : never> {
  // Check if components already exist
  const existing = await listComponents(db);
  if (existing.length > 0) {
    return [];
  }

  const inserted = [];
  for (const comp of CURATED_COMPONENTS) {
    const row = await registerComponent(db, comp);
    inserted.push(row);
  }

  return inserted;
}
