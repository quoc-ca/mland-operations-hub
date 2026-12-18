import React from 'react';
import { Navigate } from 'react-router';
import { RequireSession } from '../../shared/auth/RequireSession';
import PublicReviewListPage from './ui/PublicReviewListPage';
import MyReviewsPage from './ui/MyReviewsPage';
import GuestLookupPage from './ui/GuestLookupPage';
import CreateReviewPage from './ui/CreateReviewPage';
import OrderReviewPage from './ui/OrderReviewPage';
import ReviewDetailPage from './ui/ReviewDetailPage';
import EditReviewPage from './ui/EditReviewPage';
import ModerationQueuePage from './ui/ModerationQueuePage';
import ModerationDetailPage from './ui/ModerationDetailPage';
import './reviewmanagement.css';
import { RoleArea } from '../../shared/auth/RoleArea';

export const reviewManagementRoutes = [
  { path: '/reviews', element: <PublicReviewListPage /> },
  { path: '/member/reviews', element: <RoleArea roles={['MEMBER']}><MyReviewsPage /></RoleArea> },
  { path: '/reviews/:reviewId', element: <ReviewDetailPage /> },
  { path: '/reviews/guest/lookup', element: <Navigate to="/reviews" replace /> },
  { path: '/reviews/new', element: <RoleArea roles={['MEMBER']}><CreateReviewPage /></RoleArea> },
  { path: '/reviews/orders/:orderId', element: <RoleArea roles={['MEMBER']}><OrderReviewPage /></RoleArea> },
  { path: '/reviews/:reviewId/edit', element: <RoleArea roles={['MEMBER']}><EditReviewPage /></RoleArea> },
  // The separate "Các sản phẩm, trải nghiệm có thể đánh giá" page was folded into /member/reviews ("Chưa đánh giá" tab).
  { path: '/reviews/eligible-sources', element: <Navigate to="/member/reviews" replace /> },
  { path: '/review-moderation', element: <RoleArea roles={['STAFF', 'MANAGER']}><ModerationQueuePage /></RoleArea> },
  { path: '/review-moderation/:reviewId', element: <RoleArea roles={['STAFF', 'MANAGER']}><ModerationDetailPage /></RoleArea> },
];
