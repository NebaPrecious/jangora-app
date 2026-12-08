/** The eight notification types the app can send. Each has its own on/off switch. */
export type NotificationType =
  | 'daily_spending_reminder'
  | 'daily_savings_nudge'
  | 'budget_warning'
  | 'budget_exceeded'
  | 'weekly_digest'
  | 'monthly_report'
  | 'savings_streak'
  | 'goal_achieved';

export type NotificationSettings = Record<NotificationType, boolean>;

export interface NotificationTypeOption {
  type: NotificationType;
  title: string;
  description: string;
  icon: string;
}

export const NOTIFICATION_TYPE_OPTIONS: NotificationTypeOption[] = [
  {
    type: 'daily_spending_reminder',
    title: 'Daily spending reminder',
    description: 'An evening nudge to log today\'s expenses, only if you haven\'t yet',
    icon: 'receipt-outline',
  },
  {
    type: 'daily_savings_nudge',
    title: 'Daily savings nudge',
    description: 'A reminder to add to your savings, only if you haven\'t today',
    icon: 'wallet-outline',
  },
  {
    type: 'budget_warning',
    title: 'Budget warnings',
    description: 'When you pass 70% and 90% of your budget',
    icon: 'warning-outline',
  },
  {
    type: 'budget_exceeded',
    title: 'Budget exceeded',
    description: 'When you go over your budget',
    icon: 'alert-circle-outline',
  },
  {
    type: 'weekly_digest',
    title: 'Weekly digest',
    description: 'Your week in money, every Saturday evening',
    icon: 'analytics-outline',
  },
  {
    type: 'monthly_report',
    title: 'Monthly report',
    description: 'A summary of last month, on the 1st',
    icon: 'calendar-outline',
  },
  {
    type: 'savings_streak',
    title: 'Savings streak',
    description: 'When you hit a streak milestone, like 7 or 30 days',
    icon: 'flame-outline',
  },
  {
    type: 'goal_achieved',
    title: 'Goal achieved',
    description: 'When you reach a savings goal',
    icon: 'trophy-outline',
  },
];

export const NOTIFICATION_TYPES: NotificationType[] = NOTIFICATION_TYPE_OPTIONS.map((option) => option.type);

export function allNotificationsOn(): NotificationSettings {
  return NOTIFICATION_TYPES.reduce((settings, type) => {
    settings[type] = true;
    return settings;
  }, {} as NotificationSettings);
}

/** Keeps only known types with true/false values, filling the rest with `fallback`. */
export function toNotificationSettings(value: unknown, fallback: NotificationSettings = allNotificationsOn()): NotificationSettings {
  const source = typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};

  return NOTIFICATION_TYPES.reduce((settings, type) => {
    const entry = source[type];
    settings[type] = typeof entry === 'boolean' ? entry : fallback[type];
    return settings;
  }, {} as NotificationSettings);
}

export function countEnabled(settings: NotificationSettings): number {
  return NOTIFICATION_TYPES.filter((type) => settings[type]).length;
}

export function notificationIcon(type: string): string {
  return NOTIFICATION_TYPE_OPTIONS.find((option) => option.type === type)?.icon ?? 'notifications-outline';
}
