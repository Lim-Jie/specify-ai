type WidgetSwitches = { enabled: boolean; voiceEnabled: boolean };

/** The widget switch turns everything off, the assistant included. */
export function isVoiceEnabled(widgetConfig: WidgetSwitches | null): boolean {
  return Boolean(widgetConfig?.enabled && widgetConfig.voiceEnabled);
}
