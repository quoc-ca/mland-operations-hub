import { useMemo } from 'react';
import { useHttp } from '../../../shared/api/useHttp';
import {
  discardBannerDraft,
  fetchBannerMediaBlob,
  getPublicHomepageBanners,
  getStudioState,
  publishBannerDraft,
  saveBannerDraft,
  uploadBannerMedia,
} from './bannerStudioApi';

export function useBannerApi() {
  const http = useHttp();

  return useMemo(
    () => ({
      getStudioState: () => getStudioState(http),
      uploadBannerMedia: (file, idempotencyKey) => uploadBannerMedia(http, file, idempotencyKey),
      fetchBannerMediaBlob: (mediaId, options) => fetchBannerMediaBlob(http, mediaId, options),
      saveBannerDraft: (payload, options) => saveBannerDraft(http, payload, options),
      discardBannerDraft: (options) => discardBannerDraft(http, options),
      publishBannerDraft: (options) => publishBannerDraft(http, options),
      getPublicHomepageBanners: (options) => getPublicHomepageBanners(http, options),
    }),
    [http],
  );
}
