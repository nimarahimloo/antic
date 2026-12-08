interface TurnstileWidget {
  render: (container: HTMLElement, options: {
    sitekey: string;
    action?: string;
    theme?: "light" | "dark" | "auto";
    tabindex?: number;
    "retry-auto"?: boolean;
    "refresh-expired"?: boolean;
    callback?: (token: string) => void;
    "expired-callback"?: () => void;
    "error-callback"?: () => void;
    "before-interactive-callback"?: () => void;
    "after-interactive-callback"?: () => void;
    "unsupported-callback"?: () => void;
    language?: string;
  }) => number;
  reset: (widgetId: number) => void;
  getResponse: (widgetId: number) => string | undefined;
  remove: (widgetId: number) => void;
  ready: (callback: () => void) => void;
}

interface Window {
  turnstile: TurnstileWidget;
}