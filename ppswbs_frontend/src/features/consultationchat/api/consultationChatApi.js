// Feature-013 Consultation Chat API Client
export function consultationChatApi(request) {
  const command = (path, method, body, key, version) => request(path, {
    method,
    body,
    idempotencyKey: key,
    headers: version === undefined ? undefined : { 'If-Match-Version': String(version) },
    auth: true,
    suppressAccessDenied: true,
  });

  return {
    getContextOptions() {
      return request(`/api/v1/consultations/context-options?_t=${Date.now()}`, { method: 'GET', auth: true, suppressAccessDenied: true });
    },

    createConversation(key, body) {
      return command('/api/v1/consultations', 'POST', body, key);
    },

    listConversations({ status, unclaimed, cursor, limit } = {}) {
      return request('/api/v1/consultations', {
        method: 'GET',
        query: { status, unclaimed, cursor, limit, _t: Date.now() },
        auth: true,
        suppressAccessDenied: true,
      });
    },

    hideForMember(key, version, conversationReference) {
      return command(`/api/v1/consultations/${encodeURIComponent(conversationReference)}`, 'DELETE', undefined, key, version);
    },

    getConversation(conversationReference) {
      return request(`/api/v1/consultations/${encodeURIComponent(conversationReference)}?_t=${Date.now()}`, {
        method: 'GET',
        auth: true,
        suppressAccessDenied: true,
      });
    },

    sendMessage(key, conversationReference, body) {
      return command(`/api/v1/consultations/${encodeURIComponent(conversationReference)}/messages`, 'POST', body, key);
    },

    uploadChatMedia(key, conversationReference, file) {
      const form = new FormData();
      form.append('file', file, file.name || 'chat-image.jpg');
      return request(`/api/v1/consultations/${encodeURIComponent(conversationReference)}/media`, {
        method: 'POST',
        form,
        idempotencyKey: key,
        auth: true,
      });
    },

    claim(key, version, conversationReference) {
      return command(`/api/v1/consultations/${encodeURIComponent(conversationReference)}/claim`, 'POST', undefined, key, version);
    },

    release(key, version, conversationReference) {
      return command(`/api/v1/consultations/${encodeURIComponent(conversationReference)}/release`, 'POST', undefined, key, version);
    },

    assign(key, version, conversationReference, body) {
      return command(`/api/v1/consultations/${encodeURIComponent(conversationReference)}/assign`, 'POST', body, key, version);
    },

    recordRead(conversationReference, body) {
      return request(`/api/v1/consultations/${encodeURIComponent(conversationReference)}/read`, {
        method: 'POST',
        body,
        auth: true,
        suppressAccessDenied: true,
      });
    },

    close(key, version, conversationReference) {
      return command(`/api/v1/consultations/${encodeURIComponent(conversationReference)}/close`, 'POST', undefined, key, version);
    },

    reopen(key, version, conversationReference) {
      return command(`/api/v1/consultations/${encodeURIComponent(conversationReference)}/reopen`, 'POST', undefined, key, version);
    },
  };
}
