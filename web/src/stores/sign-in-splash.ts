import { create } from "zustand";

interface SignInSplashState {
  isOpen: boolean;
  /** True once the workspace layout is on screen. Its data may still be loading. */
  isWorkspaceReady: boolean;
  open: () => void;
  workspaceReady: () => void;
  close: () => void;
}

/** The splash between a login and the workspace. It lives outside both, so it survives the navigation. */
export const useSignInSplash = create<SignInSplashState>()((set) => ({
  isOpen: false,
  isWorkspaceReady: false,
  open: () => set({ isOpen: true, isWorkspaceReady: false }),
  workspaceReady: () => set({ isWorkspaceReady: true }),
  close: () => set({ isOpen: false }),
}));
