import { create } from 'zustand';

type UIState = {
  activeBoardId: string | null;
  setActiveBoardId: (id: string | null) => void;
};

export const useUIStore = create<UIState>((set) => ({
  activeBoardId: null,
  setActiveBoardId: (id) => set({ activeBoardId: id })
}));
