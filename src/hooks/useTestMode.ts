import { create } from 'zustand';
import { TestModeConfig } from '@/types/testing';

interface TestModeState {
  config: TestModeConfig;
  setEnabled: (enabled: boolean) => void;
  setUseMockData: (useMockData: boolean) => void;
  setFailureInjectionEnabled: (enabled: boolean) => void;
  reset: () => void;
}

const DEFAULT_CONFIG: TestModeConfig = {
  enabled: false,
  useMockData: true,
  rateLimitMultiplier: 10, // 10x more lenient
  failureInjectionEnabled: true,
  mockConfig: {
    initialPrice: 97500,
    priceSequence: [],
    orderBookSnapshots: [],
    tickIntervalMs: 100,
  },
};

export const useTestMode = create<TestModeState>((set) => ({
  config: DEFAULT_CONFIG,
  setEnabled: (enabled) => set((state) => ({
    config: { ...state.config, enabled }
  })),
  setUseMockData: (useMockData) => set((state) => ({
    config: { ...state.config, useMockData }
  })),
  setFailureInjectionEnabled: (enabled) => set((state) => ({
    config: { ...state.config, failureInjectionEnabled: enabled }
  })),
  reset: () => set({ config: DEFAULT_CONFIG }),
}));
