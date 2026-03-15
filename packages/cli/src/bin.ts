#!/usr/bin/env tsx
/**
 * CLI entry point for Tedify.
 *
 * Uses tsx shebang for direct execution during development.
 * A compiled bin entry will be added for production builds.
 */

import { run } from './index.js';

run();
