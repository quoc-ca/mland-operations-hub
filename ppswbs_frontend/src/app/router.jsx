import React from 'react';
import { createBrowserRouter } from 'react-router';
import { SessionNavigationBoundary } from '../shared/auth/SessionNavigationBoundary';
import { accountManagementRoutes } from '../features/accountmanagement';
import { designReviewRoutes } from '../features/designreview/routes';
import { readyRingSalesRoutes } from '../features/retail-order';
import { reviewManagementRoutes } from '../features/reviewmanagement/routes';
import { ringDesignConfigurationRoutes } from '../features/ringdesignconfiguration/routes';
import { consultationRoutes } from '../features/consultationchat/routes';
import { loyaltyPromotionRoutes } from '../features/loyalty-promotion';
import { productManagementRoutes } from '../features/product-management';
import { workshopRoutes } from '../workshops/routes';
import { operationsRoutes } from '../workshop-operations/routes';
import { settlementRoutes } from '../workshop-settlement/routes';
import { operatorHomeRoutes } from '../features/operatorhome/routes';
import { managerHomeRoutes } from '../features/manager-dashboard/operations/routes';
import { managerDashboardRoutes } from '../features/manager-dashboard';
import { notificationRoutes } from '../features/notification-management';
import { adminRingDifficultyRoutes } from '../features/admin-ring-difficulty';
import { homepageBannerRoutes } from '../features/homepage-banners/routes';
import HomePage from '../features/landing/HomePage';
import { PersonalizationPromptRoute } from '../features/personalization';
import AppLayout from './AppLayout';
import NotImplementedPage from './NotImplementedPage';
import NotFoundPage from './NotFoundPage';
import RouteErrorFallback from './RouteErrorFallback';

export const routes = [
  {
    element: <SessionNavigationBoundary />,
    errorElement: <RouteErrorFallback />,
    children: [
      {
        // 015 WF-07: one post-sign-in personalization prompt above every page, also the home page "/".
        element: <PersonalizationPromptRoute />,
        children: [
          // 01 · Public Landing Page (Figma Page 01 · Public: 402:2821 / 402:2980) có layout Atelier Light hoàn chỉnh với MainTopbar
          { path: '/', element: <HomePage /> },
          {
            element: <AppLayout />,
            children: [
              ...accountManagementRoutes,
              ...readyRingSalesRoutes,
              ...workshopRoutes,
              ...operationsRoutes,
              ...settlementRoutes,
              ...operatorHomeRoutes,
              ...managerHomeRoutes,
              ...managerDashboardRoutes,
              ...designReviewRoutes,
              ...reviewManagementRoutes,
              ...ringDesignConfigurationRoutes,
              ...consultationRoutes,
              ...productManagementRoutes,
              ...loyaltyPromotionRoutes,
              ...notificationRoutes,
              ...adminRingDifficultyRoutes,
              ...homepageBannerRoutes,
              { path: '/404', element: <NotFoundPage /> },
              { path: '*', element: <NotFoundPage /> },
            ],
          },
        ],
      },
    ],
  },
];

export const router = createBrowserRouter(routes);
