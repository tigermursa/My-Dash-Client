/** Read-only bridge exposed by the Electron preload (absent in the browser). */
export {};

declare global {
  interface Window {
    myDashDesktop?: {
      readonly isDesktop: true;
      readonly platform: string;
      readonly versions: {
        readonly electron: string;
        readonly chrome: string;
      };
    };
  }
}
