import { newCommandId } from '../../shared/api/http';

export function createBookingSettingsApi(http) {
  return {
    read: () => http('/api/v1/workshop-booking-settings'),
    update: (settings, key) => http('/api/v1/workshop-booking-settings', {
      method: 'PUT',
      body: settings,
      idempotencyKey: key || newCommandId(),
    }),
  };
}
