import { configure } from '@testing-library/react';
import { expect, vi } from 'vitest';
import * as matchers from '@testing-library/jest-dom/matchers';

expect.extend(matchers);

configure({ asyncUtilTimeout: 5000 });

Element.prototype.scrollIntoView = vi.fn();
window.scrollTo = vi.fn();

vi.mock('framer-motion', async () => {
    const actual = await vi.importActual('framer-motion');
    if (actual.MotionGlobalConfig) {
        actual.MotionGlobalConfig.skipAnimations = true;
    }
    return {
        ...actual,
        AnimatePresence: ({ children }) => children,
    };
});