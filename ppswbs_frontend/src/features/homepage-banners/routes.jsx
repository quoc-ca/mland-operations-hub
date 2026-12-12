import React from 'react';
import { RoleArea } from '../../shared/auth/RoleArea';
import BannerStudioPage from './ui/BannerStudioPage';

export const homepageBannerRoutes = [
  {
    path: '/operations/banners',
    element: (
      <RoleArea roles={['MANAGER']}>
        <BannerStudioPage />
      </RoleArea>
    ),
  },
];
