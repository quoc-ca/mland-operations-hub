import React from 'react';
import { RequireSession } from '../../shared/auth/RequireSession';
import AiSupportPage from './public/AiSupportPage';
import ReviewDetailPage from './review/ReviewDetailPage';
import ReviewQueuePage from './review/ReviewQueuePage';
import DesignDetailPage from './workspace/DesignDetailPage';
import DesignWorkspacePage from './workspace/DesignWorkspacePage';
import MyCustomOrdersPage from './workspace/MyCustomOrdersPage';
import CustomOrderDetailPage from './workspace/CustomOrderDetailPage';
import CustomOrderCheckoutPage from './workspace/CustomOrderCheckoutPage';
import StaffCustomOrdersPage from './workspace/StaffCustomOrdersPage';
import ManagerCustomRefundsPage from './workspace/ManagerCustomRefundsPage';
import './designreview.css';
import { MaskAdmin, RoleArea } from '../../shared/auth/RoleArea';

const INTERNAL = ['STAFF', 'MANAGER'];

// Routes for Feature-004 Design Request and Custom Manufacturing
export const designReviewRoutes = [
  { path: '/ai-support', element: <AiSupportPage /> },
  {
    path: '/design-requests/new',
    element: <DesignWorkspacePage />,
  },
  {
    path: '/design-requests/:designRequestId',
    element: <DesignDetailPage />,
  },
  {
    path: '/account/my-custom-orders',
    element: (
      <RoleArea roles={['MEMBER']}>
        <MyCustomOrdersPage />
      </RoleArea>
    ),
  },
  {
    path: '/account/my-custom-orders/:customOrderId',
    element: (
      <RoleArea roles={['MEMBER']}>
        <CustomOrderDetailPage />
      </RoleArea>
    ),
  },
  {
    path: '/account/my-custom-orders/:customOrderId/checkout',
    element: (
      <RoleArea roles={['MEMBER']}>
        <CustomOrderCheckoutPage />
      </RoleArea>
    ),
  },
  {
    path: '/staff/custom-orders',
    element: (
      <RoleArea roles={INTERNAL}>
        <StaffCustomOrdersPage />
      </RoleArea>
    ),
  },
  {
    path: '/manager/custom-orders',
    element: (
      <RoleArea roles={INTERNAL}>
        <StaffCustomOrdersPage />
      </RoleArea>
    ),
  },
  {
    path: '/manager/custom-refunds',
    element: (
      <RoleArea roles={['MANAGER']}>
        <ManagerCustomRefundsPage />
      </RoleArea>
    ),
  },
  {
    path: '/design-review-requests',
    element: (
      <RoleArea roles={INTERNAL}>
        <ReviewQueuePage />
      </RoleArea>
    ),
  },
  {
    path: '/design-review-requests/:reviewRequestId',
    element: (
      <RoleArea roles={INTERNAL}>
        <ReviewDetailPage />
      </RoleArea>
    ),
  },
];

