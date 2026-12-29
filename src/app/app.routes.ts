import { Routes } from '@angular/router';
import { AuthGuard } from './core/auth/auth.guard';

export const routes: Routes = [
  {
    path: '',
    redirectTo: 'splash',
    pathMatch: 'full',
  },

  {
    path: 'splash',
    loadComponent: () =>
      import('./features/auth/splash/splash.page').then(
        (m) => m.SplashPage,
      ),
  },

  {
    path: 'onboarding',
    loadComponent: () =>
      import('./features/onboarding/onboarding/onboarding.page').then(
        (m) => m.OnboardingPage,
      ),
  },

  {
    path: 'login',
    loadComponent: () =>
      import('./features/auth/login/login.page').then(
        (m) => m.LoginPage,
      ),
  },

  {
    path: 'register',
    loadComponent: () =>
      import('./features/auth/register/register.page').then(
        (m) => m.RegisterPage,
      ),
  },

  {
    path: 'forgot-password',
    loadComponent: () =>
      import(
        './features/auth/forgot-password/forgot-password.page'
      ).then((m) => m.ForgotPasswordPage),
  },
  
  {
    path: 'welcome',
    loadComponent: () => import('./features/auth/welcome/welcome.page').then( m => m.WelcomePage)
  },
  {
    // First onboarding step, before the goals.
    path: 'language',
    loadComponent: () => import('./features/onboarding/language/language.page').then((m) => m.LanguagePage)
  },
  {
    path: 'goal',
    loadComponent: () => import('./features/onboarding/goal/goal.page').then( m => m.GoalPage)
  },
  {
    path: 'currency',
    loadComponent: () => import('./features/onboarding/currency/currency.page').then( m => m.CurrencyPage)
  },
  {
    path: 'income',
    loadComponent: () => import('./features/onboarding/income/income.page').then( m => m.IncomePage)
  },
  {
    path: 'notifications',
    loadComponent: () => import('./features/onboarding/notifications/notifications.page').then( m => m.NotificationsPage)
  },
  {
    path: 'ai-introduction',
    loadComponent: () => import('./features/onboarding/ai-introduction/ai-introduction.page').then( m => m.AiIntroductionPage)
  },
  {
    // Target of the links in verification / password reset emails.
    path: 'auth/action',
    loadComponent: () => import('./features/auth/auth-action/auth-action.page').then((m) => m.AuthActionPage),
  },
  {
    path: 'verify-email',
    loadComponent: () => import('./features/auth/verify-email/verify-email.page').then( m => m.VerifyEmailPage)
  },
  {
    path: 'home',
    loadComponent: () => import('./features/dashboard/home/home.page').then((m) => m.HomePage),
    canActivate: [AuthGuard],
  },
  {
    path: 'dashboard',
    loadComponent: () => import('./features/dashboard/home/home.page').then((m) => m.HomePage),
    canActivate: [AuthGuard],
  },
  {
    path: 'expenses',
    loadComponent: () =>
      import('./features/expenses/list/expenses-list.page').then((m) => m.ExpensesListPage),
    canActivate: [AuthGuard],
  },
  {
    path: 'expenses/analytics',
    loadComponent: () =>
      import('./features/expenses/analytics/expense-analytics.page').then((m) => m.ExpenseAnalyticsPage),
    canActivate: [AuthGuard],
  },
  {
    path: 'expenses/add',
    loadComponent: () =>
      import('./features/expenses/form/expense-form.page').then((m) => m.ExpenseFormPage),
    canActivate: [AuthGuard],
  },
  {
    path: 'expenses/:id',
    loadComponent: () =>
      import('./features/expenses/detail/expense-detail.page').then((m) => m.ExpenseDetailPage),
    canActivate: [AuthGuard],
  },
  {
    path: 'expenses/:id/edit',
    loadComponent: () =>
      import('./features/expenses/form/expense-form.page').then((m) => m.ExpenseFormPage),
    canActivate: [AuthGuard],
  },
  {
    path: 'income/add',
    loadComponent: () => import('./features/income/form/income-form.page').then((m) => m.IncomeFormPage),
    canActivate: [AuthGuard],
  },
  {
    path: 'income/:id/edit',
    loadComponent: () => import('./features/income/form/income-form.page').then((m) => m.IncomeFormPage),
    canActivate: [AuthGuard],
  },
  {
    path: 'transactions',
    loadComponent: () =>
      import('./features/transactions/history/transactions-history.page').then((m) => m.TransactionsHistoryPage),
    canActivate: [AuthGuard],
  },
  {
    path: 'savings',
    loadComponent: () =>
      import('./features/savings/home/savings-home.page').then((m) => m.SavingsHomePage),
    canActivate: [AuthGuard],
  },
  {
    path: 'savings/goals/new',
    loadComponent: () =>
      import('./features/savings/goal-form/savings-goal-form.page').then((m) => m.SavingsGoalFormPage),
    canActivate: [AuthGuard],
  },
  {
    path: 'savings/goals/:id',
    loadComponent: () =>
      import('./features/savings/goal-detail/savings-goal-detail.page').then((m) => m.SavingsGoalDetailPage),
    canActivate: [AuthGuard],
  },
  {
    path: 'savings/goals/:id/edit',
    loadComponent: () =>
      import('./features/savings/goal-form/savings-goal-form.page').then((m) => m.SavingsGoalFormPage),
    canActivate: [AuthGuard],
  },
  {
    path: 'savings/add',
    loadComponent: () =>
      import('./features/savings/add-savings/add-savings.page').then((m) => m.AddSavingsPage),
    canActivate: [AuthGuard],
  },
  {
    path: 'savings/streak',
    loadComponent: () => import('./features/savings/streak/streak.page').then((m) => m.StreakPage),
    canActivate: [AuthGuard],
  },
  {
    path: 'savings/daily',
    loadComponent: () =>
      import('./features/savings/daily-savings/daily-savings.page').then((m) => m.DailySavingsPage),
    canActivate: [AuthGuard],
  },
  {
    path: 'budget',
    loadComponent: () => import('./features/budget/overview/budget.page').then((m) => m.BudgetPage),
    canActivate: [AuthGuard],
  },
  {
    path: 'budget/setup',
    loadComponent: () => import('./features/budget/setup/budget-setup.page').then((m) => m.BudgetSetupPage),
    canActivate: [AuthGuard],
  },
  {
    path: 'chat',
    loadComponent: () => import('./features/chat/chat.page').then((m) => m.ChatPage),
    canActivate: [AuthGuard],
  },
  {
    path: 'alerts',
    loadComponent: () => import('./features/alerts/alerts.page').then((m) => m.AlertsPage),
    canActivate: [AuthGuard],
  },
  {
    path: 'settings/notifications',
    loadComponent: () =>
      import('./features/settings/notification-settings/notification-settings.page').then((m) => m.NotificationSettingsPage),
    canActivate: [AuthGuard],
  },
  {
    path: 'settings',
    loadComponent: () => import('./features/settings/app-settings/app-settings.page').then((m) => m.AppSettingsPage),
    canActivate: [AuthGuard],
  },
  {
    path: 'settings/password',
    loadComponent: () => import('./features/settings/change-password/change-password.page').then((m) => m.ChangePasswordPage),
    canActivate: [AuthGuard],
  },
  {
    path: 'settings/privacy',
    loadComponent: () => import('./features/settings/privacy/privacy.page').then((m) => m.PrivacyPage),
    canActivate: [AuthGuard],
  },
  {
    path: 'settings/categories',
    loadComponent: () => import('./features/settings/categories/categories.page').then((m) => m.CategoriesPage),
    canActivate: [AuthGuard],
  },
  {
    path: 'help',
    loadComponent: () => import('./features/support/help/help.page').then((m) => m.HelpPage),
    canActivate: [AuthGuard],
  },
  {
    path: 'feedback',
    loadComponent: () => import('./features/support/feedback/feedback.page').then((m) => m.FeedbackPage),
    canActivate: [AuthGuard],
  },
  {
    path: 'legal',
    loadComponent: () => import('./features/support/legal/legal.page').then((m) => m.LegalPage),
  },
  {
    path: 'profile',
    loadComponent: () => import('./features/settings/profile/profile.page').then( m => m.ProfilePage),
    canActivate: [AuthGuard],
  },
];
